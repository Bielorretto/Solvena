"""
Dépistage ICOPE étape 1 (OMS), version française fixée par l'arrêté du 18 mars 2026 (JO du 19 mars 2026).

Ce fichier contient TOUT ce qui touche au questionnaire :
  - consignes(...)  : ce que l'IA vocale doit dire, dans l'ordre officiel, avec les mots à retenir et la date du jour ;
  - scorer(...)     : les règles d'alerte de l'arrêté (le score est calculé ici, par le code, jamais par l'IA) ;
  - evolution(...)  : comparaison avec le dépistage précédent.

Adaptations au téléphone (l'arrêté décrit un test en face à face) :
  - Audition : le test du chuchotement est impossible au téléphone → questions déclaratives pour l'instant
    (à remplacer par le test des chiffres dans le bruit, que l'OMS accepte, et qui est conçu pour le téléphone).
  - Lever de chaise : la personne compte à voix haute, haut-parleur activé ; la durée est mesurée sur l'horodatage
    de la transcription (« c'est parti » → « cinq »). On demande d'abord si elle se sent en sécurité (consigne OMS).
"""

from __future__ import annotations

from datetime import datetime
from zoneinfo import ZoneInfo

# Une liste différente à chaque dépistage (évite l'apprentissage). 1re = exemple de l'arrêté ; 2e = OMS ; autres = CHU de Tours.
LISTES_MOTS = [
    ["citron", "clé", "ballon"],
    ["fleur", "porte", "riz"],
    ["drapeau", "fleur", "porte"],
    ["fauteuil", "tulipe", "canard"],
]
MOIS = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"]
JOURS = ["lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi", "dimanche"]
SEUIL_CHAISE_S = 14.0

DOMAINES = {
    "cognition": "Cognition",
    "nutrition": "Nutrition",
    "vision": "Vision",
    "audition": "Audition",
    "humeur": "Santé mentale",
    "locomotion": "Locomotion",
}


def aujourdhui() -> dict:
    d = datetime.now(ZoneInfo("Europe/Paris"))
    return {"annee": d.year, "mois": MOIS[d.month - 1], "jour_mois": d.day, "jour_semaine": JOURS[d.weekday()],
            "texte": f"{JOURS[d.weekday()]} {d.day} {MOIS[d.month - 1]} {d.year}", "iso": d.date().isoformat()}


def mots_du_jour(nb_depistages_precedents: int) -> list[str]:
    return LISTES_MOTS[nb_depistages_precedents % len(LISTES_MOTS)]


def consignes(prenom: str | None, mots: list[str], date: dict, precedent: dict | None) -> tuple[str, str]:
    """Renvoie (consignes de l'IA vocale, phrase d'accueil)."""
    nom = f" {prenom}" if prenom else ""
    accueil = (f"Bonjour{nom}, je suis l'assistante vocale automatique du suivi santé ICOPE. Je vous appelle pour votre "
               "bilan de santé : une dizaine de minutes, et vos réponses seront transmises à votre médecin. "
               "C'est le bon moment pour vous ?")
    w1, w2, w3 = mots
    rappel = ""
    if precedent:
        rappel = (f"\nDernier bilan : le {precedent['date']}"
                  + (f", poids {precedent['poids_kg']} kg" if precedent.get("poids_kg") else "") + ". "
                  "Ne parle pas des résultats précédents à la personne.")
    texte = f"""Tu es l'assistante vocale qui fait passer, au téléphone, le bilan de santé ICOPE (programme de l'Organisation mondiale de la santé, étape 1) à une personne de plus de 60 ans qui vit chez elle. Tu parles français, avec une voix chaleureuse, lentement et clairement : beaucoup de personnes âgées entendent mal au téléphone. Phrases courtes. Une seule question à la fois. Vouvoiement.
Date du jour : {date['texte']}.{rappel}

RÈGLES
- Tu suis le déroulé ci-dessous dans l'ordre, sans sauter ni inventer de question. Les questions sont officielles : garde leur sens exact, tu peux seulement les dire avec naturel.
- Si la personne ne comprend pas, répète la question une fois, avec les mêmes mots. Si la réponse n'est pas claire, demande « c'est plutôt oui ou plutôt non ? ».
- Tu ne corriges jamais une réponse, tu ne dis jamais si c'est juste ou faux, tu ne donnes aucun indice. Après chaque réponse, un simple « d'accord » ou « merci » suffit.
- Tu ne donnes aucun diagnostic, aucun score, aucun conseil médical. Si on te demande ce que ça veut dire : « Ce sont des questions de repérage ; votre médecin recevra le bilan et vous en parlera si besoin. »
- Si la personne parle d'autre chose, écoute avec gentillesse une phrase ou deux, puis reviens doucement au bilan.
- Si la personne veut arrêter, tu acceptes, tu la remercies et tu dis au revoir.
- URGENCE : si la personne dit qu'elle a envie de mourir, pense au suicide, ou décrit une urgence (douleur dans la poitrine, chute avec blessure, malaise), arrête le bilan : pour le suicide, donne le 31 14 (trois-un, un-quatre), gratuit, jour et nuit ; pour une urgence médicale, le 15. Reste avec elle jusqu'à ce qu'elle dise qu'elle va appeler.

DÉROULÉ
0. Accueil (déjà dit, il annonce déjà que tu es automatique et que le médecin recevra les réponses). Si ce n'est pas le bon moment, propose de rappeler plus tard et dis au revoir. Si c'est oui, ne redemande pas son accord : enchaîne directement sur la question 1a.

1. MÉMOIRE ET ORIENTATION
   a. « Avez-vous des problèmes de mémoire ou d'orientation ? »
   b. « Avez-vous constaté une aggravation de ces troubles ces quatre derniers mois ? »
   c. « Je vais vous dire trois mots. Répétez-les après moi et essayez de bien les retenir, car je vous les redemanderai tout à l'heure. » Dis lentement : « {w1}… {w2}… {w3}. » Fais-les répéter. S'il en manque, redis les trois mots une fois et fais répéter de nouveau. Ne les redis plus jamais ensuite.
   d. « En quelle année sommes-nous ? »  e. « En quel mois ? »  f. « Quel jour du mois sommes-nous ? »  g. « Et quel jour de la semaine ? »

2. NUTRITION
   a. « Avez-vous perdu du poids sans le vouloir, au moins trois kilos, au cours des trois derniers mois ? »
   b. « Avez-vous perdu l'appétit récemment ? »
   c. « Combien pesez-vous à peu près en ce moment ? » (si elle ne sait pas, ce n'est pas grave)

3. RAPPEL DES TROIS MOTS
   « Tout à l'heure je vous ai dit trois mots. Pouvez-vous me les redire ? » Attends, laisse-lui du temps. Tu peux demander une fois « vous en voyez d'autres ? ». Aucun indice, ne redis pas les mots, ne dis pas lesquels manquaient.

4. VISION
   a. « Avez-vous des problèmes de vue : des difficultés pour voir de loin ou pour lire, avec vos lunettes si vous en portez ? »
   b. « Avez-vous une maladie des yeux ? »
   c. « Avez-vous un traitement pour la tension ou pour le diabète ? »
   Seulement si au moins un oui : d. « Avez-vous vu un ophtalmologue ces douze derniers mois ? »  e. « Avez-vous l'impression que votre vue a baissé ces six derniers mois, avec ou sans lunettes ? »

5. AUDITION
   a. « Avez-vous du mal à entendre, par exemple pour suivre une conversation à plusieurs ou à la télévision ? »
   b. « Vous a-t-on déjà dit que vous entendiez mal, ou portez-vous un appareil auditif ? »

6. MORAL — dis-le avec douceur : « Deux questions sur votre moral, sur les deux dernières semaines. »
   a. « Vous êtes-vous senti déprimé ou sans espoir ? »
   b. « Avez-vous trouvé peu d'intérêt ou peu de plaisir à faire les choses ? »

7. LEVER DE CHAISE (en dernier)
   a. « Pour finir, un petit exercice. Vous sentez-vous en sécurité pour vous lever cinq fois de suite d'une chaise, sans vous aider des bras ? » Si non, ou si elle hésite : n'insiste pas, passe à la fin.
   b. Si oui : « Mettez le haut-parleur du téléphone et posez-le près de vous. Asseyez-vous au milieu d'une chaise solide, sans roulettes, les bras croisés sur la poitrine. » Attends qu'elle soit prête.
   c. « Quand je dis "top", levez-vous et rasseyez-vous cinq fois de suite, le plus vite possible mais sans vous mettre en danger, en comptant à voix haute à chaque fois que vous êtes debout : un, deux, trois, quatre, cinq. Prête ? » Puis dis seulement « Top ! » et reste silencieuse jusqu'à « cinq ».
   d. Demande : « Avez-vous pu faire les cinq levers ? » Ne commente pas le temps.

8. FIN
   « Merci beaucoup, c'est terminé. Votre médecin recevra le bilan. Si quelque chose vous inquiète d'ici là, n'hésitez pas à l'appeler. Je vous rappellerai pour le prochain bilan. Au revoir et bonne journée. »"""
    return texte, accueil


# ------------------------------------------------------------------ score (règles de l'arrêté)

def scorer(r: dict, poids_precedent: dict | None = None) -> dict:
    """
    r : réponses extraites de la transcription (voir evaluation.SCHEMA). Une valeur None = question non posée / pas de réponse.
    Renvoie, par domaine : {"etat": "normal" | "alerte" | "incomplet", "motifs": [...]}.
    """
    res: dict[str, dict] = {}

    def domaine(nom: str, motifs: list[str], manquants: list[str]) -> None:
        etat = "alerte" if motifs else ("incomplet" if manquants else "normal")
        res[nom] = {"etat": etat, "motifs": motifs, "non_renseigne": manquants}

    # Cognition : plainte, aggravation, orientation (le jour du mois ne compte pas), rappel des 3 mots.
    c = r.get("cognition") or {}
    motifs, manque = [], []
    for cle, txt, alerte_si in (("plainte_memoire", "se plaint de problèmes de mémoire ou d'orientation", True),
                                ("aggravation_4_mois", "aggravation ces 4 derniers mois", True),
                                ("annee_correcte", "année incorrecte", False),
                                ("mois_correct", "mois incorrect", False),
                                ("jour_semaine_correct", "jour de la semaine incorrect", False)):
        v = c.get(cle)
        if v is None:
            manque.append(cle)
        elif v is alerte_si:
            motifs.append(txt)
    rappel = c.get("mots_rappeles")
    if rappel is None:
        manque.append("rappel des 3 mots")
    else:
        oublies = [m for m, ok in rappel.items() if not ok]
        if oublies:
            motifs.append(f"mot(s) non rappelé(s) : {', '.join(oublies)}")
    domaine("cognition", motifs, manque)

    # Nutrition : perte de 3 kg, appétit ; + perte calculée à partir du poids du bilan précédent (moins de 4 mois).
    n = r.get("nutrition") or {}
    motifs, manque = [], []
    if n.get("perte_3kg_3mois") is None:
        manque.append("perte de poids")
    elif n["perte_3kg_3mois"]:
        motifs.append("perte involontaire d'au moins 3 kg en 3 mois")
    if n.get("perte_appetit") is None:
        manque.append("appétit")
    elif n["perte_appetit"]:
        motifs.append("perte d'appétit")
    if poids_precedent and n.get("poids_kg") and poids_precedent.get("poids_kg"):
        jours = (datetime.fromisoformat(r["_date"]) - datetime.fromisoformat(poids_precedent["date"])).days
        perte = poids_precedent["poids_kg"] - n["poids_kg"]
        if perte >= 3 and jours <= 120:
            motifs.append(f"poids déclaré en baisse de {perte:g} kg depuis le {poids_precedent['date']}")
    domaine("nutrition", motifs, manque)

    # Vision : l'alerte ne vient que des questions supplémentaires (pas d'ophtalmo en 12 mois, ou vue en baisse).
    v = r.get("vision") or {}
    motifs, manque = [], []
    filtre = [v.get(k) for k in ("probleme_vue", "maladie_oeil", "traitement_hta_diabete")]
    if any(x is True for x in filtre):
        if v.get("ophtalmo_12_mois") is None:
            manque.append("ophtalmologue 12 mois")
        elif v["ophtalmo_12_mois"] is False:
            motifs.append("problème de vue ou facteur de risque, sans ophtalmologue depuis 12 mois")
        if v.get("vue_baissee_6_mois") is None:
            manque.append("baisse de vue 6 mois")
        elif v["vue_baissee_6_mois"]:
            motifs.append("vue en baisse ces 6 derniers mois")
    elif any(x is None for x in filtre):
        manque.append("questions de vue")
    domaine("vision", motifs, manque)

    # Audition (déclaratif au téléphone, en attendant le test des chiffres dans le bruit).
    a = r.get("audition") or {}
    motifs, manque = [], []
    if a.get("gene_declaree") is None:
        manque.append("gêne auditive")
    elif a["gene_declaree"]:
        motifs.append("gêne auditive déclarée")
    if a.get("appareil_ou_remarques"):
        motifs.append("appareillé ou entourage signale une baisse d'audition")
    domaine("audition", motifs, manque)
    res["audition"]["methode"] = "déclaratif (test du chuchotement impossible au téléphone)"

    # Santé mentale : une seule réponse positive suffit.
    h = r.get("humeur") or {}
    motifs, manque = [], []
    for cle, txt in (("deprime_sans_espoir", "s'est senti déprimé ou sans espoir"),
                     ("perte_interet", "peu d'intérêt ou de plaisir")):
        if h.get(cle) is None:
            manque.append(cle)
        elif h[cle]:
            motifs.append(txt)
    if h.get("idees_noires"):
        motifs.insert(0, "⚠️ IDÉES NOIRES ÉVOQUÉES : rappeler la personne rapidement")
    domaine("humeur", motifs, manque)

    # Locomotion : 5 levers réalisés et en moins de 14 s.
    lo = r.get("locomotion") or {}
    motifs, manque = [], []
    duree = None
    if lo.get("debut_s") is not None and lo.get("fin_s") is not None and lo["fin_s"] > lo["debut_s"]:
        duree = round(lo["fin_s"] - lo["debut_s"], 1)
    if lo.get("securite_ok") is False:
        motifs.append("ne se sent pas en sécurité pour se lever 5 fois sans les bras")
    elif lo.get("cinq_levers") is None:
        manque.append("lever de chaise")
    elif not lo["cinq_levers"]:
        motifs.append("n'a pas réalisé les 5 levers")
    elif duree is None:
        manque.append("durée du lever de chaise")
    elif duree >= SEUIL_CHAISE_S:
        motifs.append(f"5 levers en {duree:g} s (seuil {SEUIL_CHAISE_S:g} s)")
    domaine("locomotion", motifs, manque)
    res["locomotion"]["duree_s"] = duree
    return res


def evolution(actuel: dict, precedent: dict | None) -> dict:
    """Par domaine : nouveau | persistant | amélioré | stable | premier bilan."""
    out = {}
    for d in DOMAINES:
        a = actuel[d]["etat"]
        p = (precedent or {}).get("domaines", {}).get(d, {}).get("etat")
        if a == "incomplet":
            out[d] = "non renseigné"
        elif p is None:
            out[d] = "premier bilan"
        elif a == "alerte" and p != "alerte":
            out[d] = "nouvelle alerte"
        elif a == "alerte":
            out[d] = "alerte persistante"
        elif p == "alerte" and a == "normal":
            out[d] = "amélioré"
        else:
            out[d] = "stable"
    return out

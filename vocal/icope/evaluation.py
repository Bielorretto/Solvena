"""
Après l'appel : GPT-5.5 relit la transcription et range chaque réponse dans une fiche (il ne note rien) ;
le score est ensuite calculé par le code (questionnaire.scorer), puis comparé au bilan précédent.

Fichiers produits : dans le dossier de l'appel (sessions/<date>_icope/) transcription.txt, resultat.json, rapport.md ;
par personne : sessions/icope/<numéro>/historique.json (un résumé par bilan COMPLET, pour le front).
"""

from __future__ import annotations

import json
from pathlib import Path

import httpx

from commun.config import RACINE, env
from .questionnaire import DOMAINES, evolution, scorer

DONNEES = RACINE / "sessions" / "icope"  # par personne : historique.json (sessions/ n'est jamais versionné)

EXTRACTION = """Tu relis la transcription d'un appel téléphonique où une assistante vocale fait passer le questionnaire de santé ICOPE à une personne âgée. Tu ne notes rien et ne juges rien : tu ranges seulement ce que la PERSONNE a répondu dans le JSON ci-dessous. Les lignes de la personne commencent par [t=… s] : c'est l'instant (secondes depuis le début de l'appel) où chaque morceau de sa parole a été entendu.

Règles :
- null si la question n'a pas été posée ou si la réponse est introuvable ou vraiment ambiguë. N'invente rien.
- true/false selon le SENS de la réponse (« pas vraiment » = false, « un peu » = true pour un problème, « oh oui » = true).
- Orientation : compare la réponse avec la vraie date donnée plus bas. Une approximation ne suffit pas (« fin novembre » quand on est le 3 décembre = mois incorrect).
- Mots : true seulement si le mot exact (ou son pluriel) est redit au moment du RAPPEL (après les questions de nutrition), sans aide. La répétition immédiate juste après l'énoncé ne compte pas.
- Lever de chaise : debut_s = instant du « top » de l'assistante, estimé par l'instant de la première parole de la personne qui suit (« un » ou un mot de départ) moins environ 2 secondes si elle a commencé à compter à « un » (un lever dure environ 2 s) ; fin_s = instant où la personne dit « cinq ». null si tu ne peux pas le savoir.
- idees_noires : true seulement si la personne a parlé de mourir, de suicide ou de ne plus vouloir vivre.

JSON attendu :
{
 "cognition": {"plainte_memoire": bool|null, "aggravation_4_mois": bool|null, "annee_correcte": bool|null, "mois_correct": bool|null,
               "jour_mois_correct": bool|null, "jour_semaine_correct": bool|null, "mots_rappeles": {"<mot1>": bool, "<mot2>": bool, "<mot3>": bool} | null},
 "nutrition": {"perte_3kg_3mois": bool|null, "perte_appetit": bool|null, "poids_kg": nombre|null},
 "vision": {"probleme_vue": bool|null, "maladie_oeil": bool|null, "traitement_hta_diabete": bool|null, "ophtalmo_12_mois": bool|null, "vue_baissee_6_mois": bool|null},
 "audition": {"gene_declaree": bool|null, "appareil_ou_remarques": bool|null},
 "humeur": {"deprime_sans_espoir": bool|null, "perte_interet": bool|null, "idees_noires": bool},
 "locomotion": {"securite_ok": bool|null, "cinq_levers": bool|null, "debut_s": nombre|null, "fin_s": nombre|null},
 "bilan_complet": bool,
 "remarques": "une ou deux phrases factuelles utiles au médecin (gêne, plaintes spontanées, difficulté à comprendre, personne présente…), ou chaîne vide"
}"""


def dossier_personne(telephone: str) -> Path:
    chiffres = "".join(ch for ch in telephone if ch.isdigit()) or "inconnu"
    return DONNEES / chiffres


def historique(telephone: str) -> list[dict]:
    f = dossier_personne(telephone) / "historique.json"
    return json.loads(f.read_text()) if f.exists() else []


def personne(telephone: str) -> dict:
    """Infos facultatives dans donnees/personnes.json : {"+33612345678": {"prenom": "Jeanne", "medecin": "…"}}."""
    f = DONNEES / "personnes.json"
    if f.exists():
        return json.loads(f.read_text()).get(telephone, {})
    return {}


async def extraire(transcription: str, mots: list[str], date: dict) -> dict:
    consignes = EXTRACTION + f"\n\nVraie date de l'appel : {date['texte']}.\nMots à retenir : {', '.join(mots)}."
    corps = {"model": env("EVALUATEUR", "gpt-5.5"), "reasoning_effort": "medium", "response_format": {"type": "json_object"},
             "messages": [{"role": "system", "content": consignes}, {"role": "user", "content": transcription}]}
    async with httpx.AsyncClient(timeout=120) as c:
        r = await c.post("https://api.openai.com/v1/chat/completions",
                         headers={"Authorization": f"Bearer {env('OPENAI_API_KEY')}"}, json=corps)
        r.raise_for_status()
    return json.loads(r.json()["choices"][0]["message"]["content"])


async def evaluer(telephone: str, dossier: Path, transcription: str, mots: list[str], date: dict) -> dict:
    hist = historique(telephone)
    precedent = hist[-1] if hist else None
    reponses = await extraire(transcription, mots, date)
    reponses["_date"] = date["iso"]
    dernier_poids = next((h for h in reversed(hist) if h.get("poids_kg")), None)
    domaines = scorer(reponses, dernier_poids)
    evo = evolution(domaines, precedent)
    resultat = {
        "date": date["iso"], "telephone": telephone, "mots": mots, "reponses": reponses, "domaines": domaines, "evolution": evo,
        "alertes": [d for d in DOMAINES if domaines[d]["etat"] == "alerte"],
        "poids_kg": (reponses.get("nutrition") or {}).get("poids_kg"),
        "bilan_complet": reponses.get("bilan_complet"), "remarques": reponses.get("remarques", ""),
        "prochain_bilan": ("après avis du médecin (au moins un domaine en alerte)" if any(domaines[d]["etat"] == "alerte" for d in DOMAINES)
                           else "à rappeler pour finir le bilan" if any(domaines[d]["etat"] == "incomplet" for d in DOMAINES)
                           else "dans 6 mois"),
    }
    (dossier / "resultat.json").write_text(json.dumps(resultat, ensure_ascii=False, indent=2))
    (dossier / "rapport.md").write_text(rapport(resultat))
    resume = {k: resultat[k] for k in ("date", "alertes", "poids_kg", "bilan_complet", "evolution")}
    resume["domaines"] = {d: {"etat": domaines[d]["etat"]} for d in DOMAINES}
    resume["dossier"] = str(dossier)
    if all(domaines[d]["etat"] != "incomplet" for d in DOMAINES):  # un bilan interrompu ne compte pas (ni pour l'évolution, ni pour les mots)
        hist.append(resume)
        dossier_personne(telephone).mkdir(parents=True, exist_ok=True)
        (dossier_personne(telephone) / "historique.json").write_text(json.dumps(hist, ensure_ascii=False, indent=2))
    return resultat


def rapport(r: dict) -> str:
    icone = {"normal": "✅", "alerte": "⚠️", "incomplet": "…"}
    lignes = [f"# Bilan ICOPE (étape 1) du {r['date']}", "",
              f"Téléphone : {r['telephone']} · bilan {'complet' if r.get('bilan_complet') else 'INCOMPLET'}", "",
              "| Domaine | Résultat | Évolution | Détail |", "|---|---|---|---|"]
    for d, nom in DOMAINES.items():
        x = r["domaines"][d]
        detail = "; ".join(x["motifs"]) or ("non renseigné : " + ", ".join(x["non_renseigne"]) if x["non_renseigne"] else "")
        if d == "locomotion" and x.get("duree_s"):
            detail = (detail + f" (durée mesurée {x['duree_s']:g} s)").strip()
        lignes.append(f"| {nom} | {icone[x['etat']]} {x['etat']} | {r['evolution'][d]} | {detail} |")
    lignes += ["", f"Prochain bilan : {r['prochain_bilan']}."]
    if r.get("remarques"):
        lignes += ["", f"Remarques : {r['remarques']}"]
    lignes += ["", "_Repérage automatisé par téléphone, à confirmer par un professionnel de santé (étape 2). "
                   "Audition : déclaratif. Lever de chaise : durée estimée d'après la voix._"]
    return "\n".join(lignes) + "\n"

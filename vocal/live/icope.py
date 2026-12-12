"""
Programme 6 : le bilan de santé ICOPE (OMS, étape 1) par téléphone, avec EXACTEMENT le même moteur que le programme 5
(pont Twilio ⇄ GPT-Live de live/serveur.py : audio, coupures, tunnel, délégation). Seuls changent :
  - ce que dit et fait l'IA : consignes et accueil ICOPE (icope/questionnaire.py) au lieu du rôle 115 ;
  - la fin d'appel : évaluation ICOPE (icope/evaluation.py) au lieu du SI SIAO et de la fiche 115 ;
  - la parole de la personne est horodatée (mesure du lever de chaise).

Lancer :  bash lancer.sh 6 --appeler 06…   (ou sans --appeler : attend les appels sur le numéro Twilio)
Résultats : sessions/<date>_icope/ (transcription.txt, rapport.md, resultat.json) ; sessions/icope/<numéro>/historique.json
"""

from __future__ import annotations

import asyncio
import json
import time
import wave

import numpy as np
import websockets

from appel.serveur import numero_a_appeler, servir
from commun.audio import ulaw_vers_float
from commun.config import charger_env, env
from icope import evaluation
from icope.questionnaire import aujourdhui, consignes, mots_du_jour

from .serveur import URL, AppelLive

COULISSES = """Tu travailles en coulisses pour l'assistante vocale qui fait passer au téléphone le bilan de santé ICOPE à une personne âgée. Elle te confie une question ; elle dira elle-même ta réponse.
Réponds en français, en une ou deux phrases courtes et simples, faciles à dire au téléphone. Aucun diagnostic, aucun conseil médical, aucun chiffre inventé : si c'est une question de santé, la réponse est « votre médecin pourra vous répondre, il recevra le bilan ». Ne pose aucune question."""


class AppelIcope(AppelLive):
    def __init__(self, twilio_ws) -> None:
        super().__init__(twilio_ws)
        self.journal.dossier = self.journal.dossier.rename(self.journal.dossier.with_name(self.journal.dossier.name.replace("_live", "_icope")))
        self.morceaux: list[tuple[str, float, str]] = []  # (rôle, secondes depuis le début, texte)
        self.date = aujourdhui()
        self.mots: list[str] = []

    # ------------------------------------------------------------------ transcription horodatée

    def _ajouter(self, qui: str, texte: str) -> None:
        if qui != "fin":
            self.morceaux.append((qui, round(time.monotonic() - self.t0, 1), texte))
        super()._ajouter(qui, texte)

    def transcription(self) -> str:
        lignes: list[list] = []
        for qui, t, texte in self.morceaux:
            if not lignes or lignes[-1][0] != qui:
                lignes.append([qui, []])
            lignes[-1][1].append((t, texte))
        sortie = []
        for qui, m in lignes:
            if qui == "assistant":
                sortie.append("Assistante : " + "".join(x for _, x in m).strip())
            else:
                sortie.append("Personne : " + " ".join(f"[t={t:g} s]{x}" for t, x in m if x.strip()))
        return "\n".join(sortie)

    def _garder(self) -> None:
        """Transcription sur disque à chaque réplique (pas d'envoi au SI SIAO : ce n'est pas un appel 115)."""
        (self.journal.dossier / "transcription.txt").write_text(self.transcription() + "\n")

    # ------------------------------------------------------------------ GPT-Live (comme le programme 5, consignes ICOPE)

    async def _ouvrir(self) -> None:
        hist = evaluation.historique(self.telephone)
        self.mots = mots_du_jour(len(hist))
        precedent = next((h for h in reversed(hist) if h.get("poids_kg")), hist[-1] if hist else None)
        texte, accueil = consignes(evaluation.personne(self.telephone).get("prenom"), self.mots, self.date,
                                   {"date": precedent["date"], "poids_kg": precedent.get("poids_kg")} if precedent else None)
        (self.journal.dossier / "consignes.txt").write_text(texte)
        (self.journal.dossier / "appel.json").write_text(json.dumps({"telephone": self.telephone, "mots": self.mots, "date": self.date},
                                                                    ensure_ascii=False, indent=2))
        self.oa = await websockets.connect(URL, additional_headers={"Authorization": f"Bearer {env('OPENAI_API_KEY')}"}, max_size=None)
        session = {
            "model": env("LIVE_MODELE", "gpt-live-1.1"),
            "instructions": texte,
            "audio": {"format": {"type": "audio/pcmu", "rate": 8000}, "output": {"voice": env("LIVE_VOIX", "brise")}},
            "input": [{"type": "message", "role": "developer", "content": [{"type": "input_text", "text":
                       f"L'appel commence. Parle français. Dis d'abord exactement : « {accueil} » Puis écoute la réponse."}]}],
            "delegation": {"type": "responses", "responses": {
                "model": env("LIVE_PENSEUR", "gpt-5.5"),
                "instructions": COULISSES,
                "reasoning": {"effort": env("LIVE_REFLEXION", "medium")},
            }},
        }
        await self.oa.send(json.dumps({"type": "session.start", "event_id": "debut", "session": session}))
        self.journal.log("icope", f"bilan n°{len(hist) + 1} · mots : {', '.join(self.mots)} · {session['model']} · voix "
                                  f"{session['audio']['output']['voice']}")

    # ------------------------------------------------------------------ fin d'appel : évaluation ICOPE

    async def _terminer(self) -> None:
        self._ajouter("fin", "")  # écrit la dernière réplique dans le journal
        self.lignes = [l for l in self.lignes if l["role"] != "fin" and l["content"].strip()]
        duree = self.secondes or (time.monotonic() - self.t0)
        self.journal.log("coût", f"GPT-Live {duree:.0f} s ≈ {duree / 60 * 0.05:.3f} $ (+ évaluation)")
        self._garder()
        if any(l["role"] == "user" for l in self.lignes):
            try:
                r = await asyncio.shield(evaluation.evaluer(self.telephone, self.journal.dossier, self.transcription(), self.mots, self.date))
                incomplets = [d for d, x in r["domaines"].items() if x["etat"] == "incomplet"]
                etat = (f"INCOMPLET ({', '.join(incomplets)})" if incomplets else "complet")
                self.journal.log("BILAN", f"{etat} · alertes : {', '.join(r['alertes']) or 'aucune'} → {self.journal.dossier / 'rapport.md'}")
            except Exception as e:
                self.journal.log("BILAN", f"évaluation non faite : {e!r}"[:300])
        for nom, blocs in (("micro.wav", self.micro), ("ia.wav", self.ia)):
            if blocs:
                x = (np.clip(ulaw_vers_float(b"".join(blocs)), -1, 1) * 32767).astype(np.int16)
                with wave.open(str(self.journal.dossier / nom), "wb") as w:
                    w.setnchannels(1)
                    w.setsampwidth(2)
                    w.setframerate(8000)
                    w.writeframes(x.tobytes())
        self.journal.terminer([], None)


async def gerer(ws) -> None:
    await AppelIcope(ws).gerer()


def main() -> None:
    charger_env()
    if not env("OPENAI_API_KEY"):
        raise SystemExit("OPENAI_API_KEY manquante dans .env")
    try:
        asyncio.run(servir(None, numero_a_appeler(), gerer))
    except KeyboardInterrupt:
        print("\nServeur arrêté.")


if __name__ == "__main__":
    main()

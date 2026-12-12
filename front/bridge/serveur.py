"""
Pont vocal ICOPE → tableau de bord Solvena (bibliothèque standard uniquement).

Lit les fichiers que le programme vocal écrit (test_vocal/sessions/) et les sert au front dans son format :
  GET /patients/<numéro>/dashboard  → Dashboard   (src/types.ts)
  GET /patients/<numéro>/reports    → Reports
Les autres routes (profil, planning, notifications) répondent 404 : le front garde alors ses données d'exemple.

Lancer :  python3 bridge/serveur.py /chemin/vers/test_vocal      (port 8787)
Front  :  VITE_API_URL=http://127.0.0.1:8787 npm run dev   puis  http://localhost:5173/?patient=33612345678
"""

from __future__ import annotations

import json
import re
import sys
import wave
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

PORT = 8787
DOMAINES = {"cognition": "cognition", "nutrition": "nutrition", "vision": "vision", "audition": "audition",
            "humeur": "humeur", "locomotion": "mobilite"}  # nom côté vocal → nom côté front
NOMS = {"cognition": "Mémoire", "nutrition": "Nutrition", "vision": "Vision", "audition": "Audition", "humeur": "Humeur",
        "mobilite": "Mobilité"}  # comme src/domains.ts


def niveau(domaine: dict) -> int:
    """ICOPE ne dit que « alerte ou non ». shortcut: alerte = 1 « À surveiller », 2 « Urgent » seulement pour des idées
    noires ; choix produit à faire valider par un médecin avant de vrais patients."""
    if domaine.get("etat") != "alerte":
        return 0
    return 2 if any("IDÉES NOIRES" in m for m in domaine.get("motifs", [])) else 1


def bilans(vocal: Path, numero: str) -> list[dict]:
    """Bilans complets de la personne, du plus ancien au plus récent, avec leur resultat.json complet."""
    f = vocal / "sessions" / "icope" / numero / "historique.json"
    if not f.exists():
        return []
    out = []
    for h in json.loads(f.read_text()):
        dossier = Path(h["dossier"])
        if not dossier.is_absolute():
            dossier = vocal / dossier
        r = dossier / "resultat.json"
        if r.exists():
            out.append({"dossier": dossier, "resultat": json.loads(r.read_text())})
    return out


def date_heure(dossier: Path, date: str) -> str:
    m = re.match(r"(\d{4}-\d{2}-\d{2})_(\d{2})-(\d{2})-(\d{2})", dossier.name)  # sessions/2026-12-11_14-30-05_icope
    return f"{m[1]}T{m[2]}:{m[3]}:{m[4]}" if m else f"{date}T00:00:00"


def duree_min(dossier: Path) -> int:
    try:
        with wave.open(str(dossier / "micro.wav")) as w:
            return max(1, round(w.getnframes() / w.getframerate() / 60))
    except (OSError, wave.Error):
        return 0


def transcription(dossier: Path) -> list[dict]:
    f = dossier / "transcription.txt"
    lignes = []
    for l in (f.read_text().splitlines() if f.exists() else []):
        qui, _, texte = l.partition(" : ")
        texte = re.sub(r"\[t=[\d.]+ s\]", " ", texte).strip()  # horodatage du lever de chaise, inutile à l'affichage
        if texte:
            lignes.append({"who": "agent" if qui == "Assistante" else "patient", "text": re.sub(r"\s+", " ", texte)})
    return lignes


def prenom(vocal: Path, numero: str) -> str:
    f = vocal / "sessions" / "icope" / "personnes.json"  # {"+33612345678": {"prenom": "Jeanne"}}
    if f.exists():
        for tel, infos in json.loads(f.read_text()).items():
            if re.sub(r"\D", "", tel) == numero:
                return infos.get("prenom", "")
    return ""


def tableau(vocal: Path, numero: str) -> dict | None:
    b = bilans(vocal, numero)
    if not b:
        return None
    dernier = b[-1]["resultat"]
    domaines = []
    for nom, cote_front in DOMAINES.items():
        d = dernier["domaines"][nom]
        domaines.append({"id": cote_front, "level": niveau(d), "note": "; ".join(d.get("motifs", [])) or None,
                         "history": [{"date": x["resultat"]["date"], "level": niveau(x["resultat"]["domaines"][nom])} for x in b]})
    return {"patient": {"id": numero, "firstName": prenom(vocal, numero) or "Patient", "lastName": "", "age": 0, "city": ""},
            "lastCall": {"date": dernier["date"], "durationMin": duree_min(b[-1]["dossier"])},
            "nextCall": None, "domains": domaines}


def rapports(vocal: Path, numero: str) -> dict | None:
    b = bilans(vocal, numero)
    if not b:
        return None
    appels = []
    for x in b:
        r = x["resultat"]
        motifs = [f"{NOMS[DOMAINES[n]]} : {m}" for n, d in r["domaines"].items() for m in d.get("motifs", [])]
        appels.append({"id": x["dossier"].name, "date": date_heure(x["dossier"], r["date"]), "durationMin": duree_min(x["dossier"]),
                       "levels": {DOMAINES[n]: niveau(d) for n, d in r["domaines"].items()},
                       "ai": {"summary": r.get("remarques") or "Aucune remarque particulière.", "points": motifs or ["Aucune alerte"]},
                       "transcript": transcription(x["dossier"])})
    return {"calls": appels, "global": None}  # le vocal ne rédige pas encore de rapport global


class Pont(BaseHTTPRequestHandler):
    vocal: Path

    def do_GET(self) -> None:
        m = re.fullmatch(r"/patients/(\d{6,15})/(dashboard|reports)", self.path.split("?")[0])  # numéro en chiffres seulement
        corps = (tableau if m[2] == "dashboard" else rapports)(self.vocal, m[1]) if m else None
        self.send_response(200 if corps else 404)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        origine = self.headers.get("Origin", "")
        if re.fullmatch(r"http://(localhost|127\.0\.0\.1):\d+", origine):  # le front en local seulement
            self.send_header("Access-Control-Allow-Origin", origine)
        self.end_headers()
        self.wfile.write(json.dumps(corps if corps else {"erreur": "introuvable"}, ensure_ascii=False).encode())


def main() -> None:
    if len(sys.argv) != 2 or not (Path(sys.argv[1]) / "sessions").is_dir():
        raise SystemExit("Usage : python3 bridge/serveur.py /chemin/vers/test_vocal   (le dossier qui contient sessions/)")
    Pont.vocal = Path(sys.argv[1]).resolve()
    print(f"Pont prêt sur http://127.0.0.1:{PORT} (données : {Pont.vocal / 'sessions'})")
    ThreadingHTTPServer(("127.0.0.1", PORT), Pont).serve_forever()


if __name__ == "__main__":
    main()

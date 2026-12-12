# Programme 6 : bilan de santé ICOPE par téléphone

Même moteur que le programme 5 (pont Twilio ⇄ GPT-Live, `live/serveur.py`, non modifié) ; seuls changent ce que dit
l'IA et la fin d'appel.

    bash lancer.sh 6 --appeler 0612345678     # le bot appelle ce numéro et fait passer le bilan

| Fichier | Rôle |
|---|---|
| `live/icope.py` | Programme 6 : hérite de `AppelLive` (programme 5), consignes ICOPE, transcription horodatée, évaluation en fin d'appel |
| `icope/questionnaire.py` | Déroulé officiel (arrêté du 18 mars 2026, JO du 19/03/2026), listes de 3 mots, **règles de score (code, pas LLM)**, évolution |
| `icope/evaluation.py` | Après l'appel : GPT-5.5 range les réponses (JSON), le code calcule le score, rapport + historique |

Résultats : `sessions/<date>_icope/` (rapport.md, resultat.json, transcription.txt, micro.wav, ia.wav) et
`sessions/icope/<numéro>/historique.json` (un résumé par bilan complet, pour le futur front web/mobile).

Clés nécessaires dans `.env` : OPENAI_API_KEY (accès GPT-Live + gpt-5.5) et TWILIO_* (voir `.env.example`).

À savoir :
- Le serveur doit avoir une connexion internet stable : si le téléphone qui fait tourner le serveur est aussi celui
  qu'on appelle, en données mobiles, le tunnel se coupe pendant l'appel (Twilio raccroche).
- Audition : questions déclaratives (le test du chuchotement est impossible au téléphone).
- Lever de chaise : durée estimée d'après l'horodatage de la voix (« top » → « cinq »), seuil 14 s.
- Données de santé : ne jamais partager `.env` ni `sessions/`.

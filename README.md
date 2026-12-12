# Solvena

Suivi de prévention pour les personnes âgées : un assistant vocal fait passer le dépistage ICOPE (OMS) par téléphone, et les résultats s'affichent dans un tableau de bord pour le médecin et les proches.

- `front/` : tableau de bord web (React + Vite). Voir `front/README.md`.
- [Test de cinq levers de chaise](front/mobilite/README.md) avec MediaPipe. Dans `front/`, lancer `npm ci` puis `npm run mobilite`.
- `vocal/` : assistant vocal (Python, Twilio ⇄ GPT-Live). Voir `vocal/README.md` et `vocal/ICOPE.md`.
- `front/bridge/serveur.py` : relie les bilans du vocal au tableau de bord.

Les clés vont dans `vocal/.env` (modèle : `vocal/.env.example`), jamais dans le code.

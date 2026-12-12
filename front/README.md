# Solvena · tableau de bord

Front du suivi ICOPE par appel vocal. React + TypeScript + Vite.

```bash
npm install
npm run dev      # http://localhost:5173
npm run build    # vérifie les types et produit dist/
```

## Données

Sans configuration, la page affiche l'exemple `src/data/jeanne.json`.
Pour brancher le backend vocal, créer un fichier `.env.local` :

```
VITE_API_URL=https://api.exemple.fr
```

Le front appelle alors `GET {VITE_API_URL}/patients/{id}/dashboard` (id lu dans `?patient=…`, par défaut `jeanne-martin`)
et attend un JSON au format `Dashboard` décrit dans `src/types.ts` :

| Champ | Contenu |
|---|---|
| `patient` | `id`, `firstName`, `lastName`, `age`, `city` |
| `lastCall` | `date` (ISO), `durationMin` |
| `nextCall` | date-heure ISO ou `null` |
| `domains[]` | `id` (`mobilite`, `cognition`, `audition`, `vision`, `humeur`, `nutrition`), `level` (0 stable, 1 à surveiller, 2 urgent), `history` (derniers appels du plus ancien au plus récent : `{ date, level }`, le graphique montre les 5 derniers), `note` (une phrase pour la famille, seulement si `level > 0`) |

La page Profil appelle `GET {VITE_API_URL}/patients/{id}/profile` et attend un JSON au format `Profile` (`src/types.ts`, exemple fictif dans `src/data/jeanne-profile.json`) : `person` (identité, adresse, téléphone), `medical` (médecin traitant, pathologies, allergies, notes), `treatments[]` (nom, dose, prise, motif), `relatives[]` (nom, lien, statut `principal` / `urgence` / `proche`, téléphone, e-mail, reçoit les alertes ou non).

La page Rapports appelle `GET {VITE_API_URL}/patients/{id}/reports` et attend un JSON au format `Reports` (exemple fictif dans `src/data/jeanne-reports.json`) : `calls[]` (date, durée, niveau de chaque domaine, rapport IA `{ summary, points }`, transcription `[{ who: agent|patient, text }]`) et `global` (rapport IA sur l'ensemble des appels).

La page Notifications appelle `GET {VITE_API_URL}/patients/{id}/notifications` (du plus récent au plus ancien, format `AppNotification` : `kind` alerte / appel / rapport / rappel, `level` pour les alertes, `title`, `text`, `read`). Le statut « lu » n'est pas encore renvoyé au backend : il faudra une route pour l'enregistrer.

La page Planning appelle `GET {VITE_API_URL}/patients/{id}/planning` (`PlanningEvent[]` : `date`, `kind` appel / rdv, `title`, `place`). Les rendez-vous ajoutés et les Paramètres ne sont pas encore envoyés au backend (Paramètres : enregistrés dans le navigateur seulement).

Ces données sont des données de santé : le backend doit les servir derrière une authentification.

## Brancher le vocal ICOPE

`bridge/serveur.py` lit les fichiers du programme vocal (`test_vocal/sessions/`) et les sert au front (Python 3, aucune dépendance) :

    python3 bridge/serveur.py /chemin/vers/test_vocal          # port 8787
    VITE_API_URL=http://127.0.0.1:8787 npm run dev
    # puis http://localhost:5173/?patient=33612345678   (le numéro appelé, en chiffres)

- Accueil et Rapports viennent des vrais bilans (`historique.json` + `resultat.json` + `transcription.txt` de chaque appel). Seuls les bilans complets apparaissent, comme dans l'historique du vocal.
- Le prénom vient de `sessions/icope/personnes.json` s'il existe.
- Profil et Planning affichent « Pas encore disponible » ; les notifications sont vides.
- Correspondance des niveaux (à valider par un médecin) : alerte ICOPE = « À surveiller », « Urgent » seulement si des idées noires ont été évoquées.

Le niveau 1 « à surveiller » n'existe pas dans ICOPE (étape 1 = alerte oui/non) : c'est un choix produit à faire valider par un médecin.

## Fichiers

- `src/App.tsx` : chargement des données, état (domaine sélectionné, menu)
- `src/components/InfoPanel.tsx` : état global, liste des domaines, appels
- `src/components/Sidebar.tsx` : menu caché derrière le bouton à 3 barres, liens vers les pages (`#/profil`…, liste dans `src/routes.ts`)
- `bridge/serveur.py` : pont entre les fichiers du vocal ICOPE et le front
- `src/pages/ProfilePage.tsx` : profil (onglets Informations et Proches)
- `src/pages/PlanningPage.tsx` : calendrier des appels et rendez-vous
- `src/pages/SettingsPage.tsx` : appels, notifications, partage avec les proches
- `src/pages/HelpPage.tsx` : urgences, questions fréquentes, contact
- `src/pages/NotificationsPage.tsx` : historique des notifications (filtres, non lues)
- `src/pages/ReportsPage.tsx` : rapports (évolution, rapport IA et transcription par appel, rapport global)
- `src/brain/engine.ts` : cerveau en réseau de neurones (canvas 2D), zones d'alerte, rotation
- `src/components/DomainDetail.tsx` : panneau de détail d'un domaine (graphique des 5 derniers appels)
- `src/background/engine.ts` : fond animé (bandes translucides et particules)
- `src/brain/network.json` : points et liens échantillonnés sur un modèle 3D de cerveau (CC0, OpenGameArt)

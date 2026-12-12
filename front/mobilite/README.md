# Solvena · Mobilité

Dans `front/`, avec Node.js 24 et npm, exécuter `npm ci` puis `npm run mobilite`. Ouvrir [le compteur](http://localhost:5174/). Le premier lancement récupère le modèle officiel MediaPipe Full et vérifie son empreinte. Les traitements sont locaux. Les images de la caméra restent dans le navigateur. Les essais ne sont pas envoyés au dossier patient.

## Cinq levers de chaise

Le prototype propose un seul exercice inspiré d’ICOPE. Utiliser une chaise stable et rester assis pendant le décompte de trois secondes. Au signal, se lever complètement et se rasseoir cinq fois. Le compteur estime le temps du signal au dernier retour assis. Cette variante laisse libre la position des bras. Elle ne fournit pas de score clinique.

## Cadrage

Avant le test, le sélecteur propose le format 4:3 par défaut et le 16:9 pour comparer le champ visible. Le navigateur privilégie une image sans recadrage quand la webcam le permet. Solvena demande le zoom minimum et affiche « Zoom min. » uniquement si la caméra confirme ce réglage. Le champ réel dépend de l’objectif et des modes du pilote. Aucun changement de format en cours de mesure.

## Limites du prototype

Garder la caméra fixe et cadrer le buste en position assise. Le compteur prend la médiane des repères de la personne pendant le décompte. Les déplacements sont exprimés en fractions de sa hauteur de buste. Si les hanches sont hors champ, la largeur des épaules et la hauteur entre épaules et coudes servent de repères de secours. Les épaules peuvent sortir en haut de l’image pendant le lever. Les mains et les pieds ne sont pas requis.

Une perte de suivi de 3,5 secondes ou moins laisse tourner le chrono. Si la perte dure davantage, le nombre de levers est conservé et le chrono se fige. La reprise est automatique après un bref retour assis stable. Le temps affiché exclut la pause et le résultat le signale. Aucune répétition ne peut être déduite d’une absence d’image. Le compteur attend un retour assis visible après le cinquième lever.

Le compteur reçoit les positions des repères MediaPipe et leur visibilité. Il ne classe ni les personnes ni leur couleur de peau. La qualité des repères peut varier selon le cadrage, l’éclairage et la personne. Les tests de proportions simulées ne valident pas la performance pour toutes les morphologies ou carnations. Les appuis et l’extension complète des jambes restent à vérifier.

## Essai FaceTime

Ouvrir [le mode FaceTime](http://localhost:5174/#facetime) sur un appareil Apple compatible. Renseigner un numéro ou une adresse Apple puis toucher **Ouvrir FaceTime**. Le lien `facetime:` ouvre l’application avec confirmation système. Le contact reste dans le formulaire local. Aucun appel n’est déclenché au chargement.

FaceTime ne fournit pas son flux à la page. Pour un essai simultané, utiliser une caméra indépendante pour le compteur. Le compteur accepte aussi un autre flux vidéo autorisé via `trackVideo` dans `camera.js`. Aucun SMS ni service téléphonique n’est nécessaire.

## Raccordement à une conversation GPT-Live

Ouvrir [le mode voix externe](http://localhost:5174/#appel) pour couper la lecture locale des nombres. Les bips de départ restent disponibles. La page déclenche un événement `solvena:chaise` au départ, à chaque lever, lors des pauses et reprises, à l’arrêt ou à la fin. Exemple dans le code qui détient déjà une session GPT-Live ouverte, sans mettre de clé API dans la page.

```js
import { instructionLive } from './appel.js'

window.addEventListener('solvena:chaise', ({detail}) => {
  const instruction = instructionLive(detail)
  if (instruction) sessionLive.send(JSON.stringify(instruction))
})
```

Le cinquième signal `{type:'lever',levers:5}` demande de dire « Cinq ». Seul `{type:'fin',levers:5,duree_ms:9300,pause:false}` confirme le retour assis final. Le temps est un exemple. Un arrêt volontaire produit `arret`. La connexion à GPT-Live et l’audio FaceTime sont à fournir par l’application hôte. Aucun transfert automatique entre les deux.

Les tests du compteur, de la capture et des annonces se lancent avec `npm run test:mobilite` dans `front/`.

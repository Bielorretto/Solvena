// Brain regions for the "what does this part do" tooltip. Simplified general-knowledge anatomy.
// Mesh axes: y front (-1) … back (+1), z bottom (-0.78) … top (+0.78), x left/right.

export type RegionId = 'frontal' | 'moteur' | 'sensitif' | 'parietal' | 'temporal' | 'occipital' | 'cervelet'

/** shortcut: region from position by hand-tuned boundaries, good enough for a lateral view; use a labelled atlas if precision matters. */
export function regionOf([, y, z]: readonly number[]): RegionId {
  if (y > 0.42 && z < -0.32) return 'cervelet'
  if (z < -0.12 + 0.12 * y && y > -0.62 && y < 0.5) return 'temporal' // lateral fissure rises toward the back
  if (y > 0.62) return 'occipital'
  const c = -0.05 + 0.25 * z // central sulcus, slanting back toward the bottom
  if (y > c - 0.17 && y <= c && z > -0.1) return 'moteur'
  if (y > c && y <= c + 0.17 && z > -0.1) return 'sensitif'
  return y > c ? 'parietal' : 'frontal'
}

export const REGION_INFO: Record<RegionId, { name: string; text: string }> = {
  frontal: { name: 'Lobe frontal', text: 'Le « chef d’orchestre » : il planifie, décide, garde l’attention et contrôle le comportement. À gauche chez la plupart des gens, il produit aussi la parole (aire de Broca).' },
  moteur: { name: 'Cortex moteur', text: 'Une bande juste devant le sillon central qui commande les mouvements volontaires. Chaque moitié du cerveau commande le côté opposé du corps.' },
  sensitif: { name: 'Cortex sensitif', text: 'Juste derrière le sillon central, il reçoit le toucher, la température, la douleur et la position du corps.' },
  parietal: { name: 'Lobe pariétal', text: 'Il assemble les informations des sens pour se repérer dans l’espace, estimer les distances, lire, compter et guider les gestes.' },
  temporal: { name: 'Lobe temporal', text: 'Il traite les sons et la compréhension du langage (aire de Wernicke). En profondeur, l’hippocampe enregistre les nouveaux souvenirs.' },
  occipital: { name: 'Lobe occipital', text: 'À l’arrière du crâne, c’est le centre de la vision : il analyse les formes, les couleurs et les mouvements de ce que voient les yeux.' },
  cervelet: { name: 'Cervelet', text: 'Sous l’arrière du cerveau, il coordonne les mouvements, règle l’équilibre et la posture, et permet d’apprendre des gestes automatiques comme marcher.' },
}

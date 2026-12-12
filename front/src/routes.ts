// Pages of the app, addressed by the URL hash (#/profil) so the browser back button works.
export const PAGES = {
  accueil: 'Accueil', profil: 'Profil', rapports: 'Rapports', planning: 'Planning',
  notifications: 'Notifications', parametres: 'Paramètres', aide: 'Aide',
} as const
export type Page = keyof typeof PAGES

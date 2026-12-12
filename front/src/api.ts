import type { AppNotification, Dashboard, PlanningEvent, Profile, Reports } from './types'
import sample from './data/jeanne.json'
import sampleProfile from './data/jeanne-profile.json'
import sampleReports from './data/jeanne-reports.json'
import sampleNotifications from './data/jeanne-notifications.json'
import samplePlanning from './data/jeanne-planning.json'

const API = import.meta.env.VITE_API_URL as string | undefined

/**
 * Single entry point for data. Without VITE_API_URL the bundled (fictional) examples are used,
 * so the front works before the backend exists. With it: GET {VITE_API_URL}/patients/{id}/<route>.
 * The voice bridge (bridge/serveur.py) serves dashboard and reports; the other routes answer 404.
 */
async function get<T>(patientId: string, route: string, example: unknown): Promise<T> {
  if (!API) return example as T
  const res = await fetch(`${API}/patients/${encodeURIComponent(patientId)}/${route}`)
  if (res.status === 404) throw new Error(route === 'dashboard' || route === 'reports'
    ? 'Aucun bilan pour ce patient : vérifiez le numéro dans l’adresse (?patient=…).'
    : 'Pas encore disponible : le serveur ne fournit pas encore cette page.')
  if (!res.ok) throw new Error(`Chargement impossible (${res.status})`)
  return (await res.json()) as T
}

export const fetchDashboard = (id: string) => get<Dashboard>(id, 'dashboard', sample)
export const fetchProfile = (id: string) => get<Profile>(id, 'profile', sampleProfile)
export const fetchReports = (id: string) => get<Reports>(id, 'reports', sampleReports)
export const fetchPlanning = (id: string) => get<PlanningEvent[]>(id, 'planning', samplePlanning)
// no notifications from the server yet: an empty list rather than an error on the home page
export const fetchNotifications = (id: string) =>
  get<AppNotification[]>(id, 'notifications', sampleNotifications).catch((): AppNotification[] => (API ? [] : sampleNotifications as AppNotification[]))

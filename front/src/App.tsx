import { useEffect, useState } from 'react'
import type { AppNotification, Dashboard, DomainId, Level } from './types'
import { fetchDashboard, fetchNotifications } from './api'
import { Brain } from './brain/Brain'
import { Waves } from './background/Waves'
import { Sidebar } from './components/Sidebar'
import { InfoPanel } from './components/InfoPanel'
import { DomainDetail } from './components/DomainDetail'
import { ProfilePage } from './pages/ProfilePage'
import { ReportsPage } from './pages/ReportsPage'
import { NotificationsPage } from './pages/NotificationsPage'
import { PlanningPage } from './pages/PlanningPage'
import { SettingsPage } from './pages/SettingsPage'
import { HelpPage } from './pages/HelpPage'
import { ChatBot } from './components/ChatBot'
import { PAGES, type Page } from './routes'

const PATIENT_ID = new URLSearchParams(location.search).get('patient') ?? 'jeanne-martin'
const readHash = () => location.hash.replace(/^#\/?/, '') || 'accueil'

export default function App() {
  const [data, setData] = useState<Dashboard | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [selected, setSelected] = useState<DomainId | null>(null)
  const [menuOpen, setMenuOpen] = useState(false)
  const [route, setRoute] = useState(readHash)
  const [notifs, setNotifs] = useState<AppNotification[]>([])

  useEffect(() => { fetchDashboard(PATIENT_ID).then(setData, e => setError(String(e.message ?? e))) }, [])
  useEffect(() => { fetchNotifications(PATIENT_ID).then(setNotifs, e => setError(String(e.message ?? e))) }, [])
  // shortcut: read state is kept in the page only; the backend needs a route to save it (e.g. POST …/notifications/read)
  const markRead = (ids: string[]) => setNotifs(ns => ns.map(n => (ids.includes(n.id) ? { ...n, read: true } : n)))
  useEffect(() => {
    const on = () => setRoute(readHash())
    addEventListener('hashchange', on)
    return () => removeEventListener('hashchange', on)
  }, [])

  const page: Page = route in PAGES ? (route as Page) : 'accueil'
  const levels: Partial<Record<DomainId, Level>> = {}
  data?.domains.forEach(d => { levels[d.id] = d.level })
  const unread = notifs.filter(n => !n.read).length
  const detail = data?.domains.find(d => d.id === selected)

  return (
    <div className="app">
      <Sidebar open={menuOpen} onToggle={() => setMenuOpen(o => !o)} unread={unread} page={page} />
      <main className="stage">
        <Waves />
        {route === 'accueil' ? (
          <>
            <div className="brain-blur" aria-hidden="true" />
            <div className={detail ? 'brain-wrap faded' : 'brain-wrap'}>
              <Brain levels={levels} selected={selected} />
            </div>
            {detail && <DomainDetail domain={detail} onClose={() => setSelected(null)} />}
            {data && <InfoPanel data={data} selected={selected} onSelect={setSelected} />}
            {error && <p className="error" role="alert">{error}</p>}
          </>
        ) : route === 'profil' ? (
          <ProfilePage patientId={PATIENT_ID} />
        ) : route === 'rapports' ? (
          <ReportsPage patientId={PATIENT_ID} name={data?.patient.firstName ?? 'Patient'} />
        ) : route === 'notifications' ? (
          <NotificationsPage items={notifs} onRead={markRead} />
        ) : route === 'planning' ? (
          <PlanningPage patientId={PATIENT_ID} />
        ) : route === 'parametres' ? (
          <SettingsPage name={data?.patient.firstName ?? 'la personne suivie'} />
        ) : route === 'aide' ? (
          <HelpPage />
        ) : (
          // shortcut: no login yet, so "Se déconnecter" (and unknown addresses) land here
          <div className="page soon">
            <h1>{route === 'deconnexion' ? 'Déconnexion' : 'Page introuvable'}</h1>
            <p>Bientôt disponible.</p>
            <a className="btn" href="#/accueil">Retour à l’accueil</a>
          </div>
        )}
      </main>
      <ChatBot page={page} name={data?.patient.firstName ?? 'la personne suivie'} />
    </div>
  )
}

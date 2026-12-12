import { useState } from 'react'
import type { AppNotification } from '../types'
import { LEVEL_KEY } from '../domains'

const ICON: Record<AppNotification['kind'], string> = {
  alerte: 'M12 3 2 20h20L12 3ZM12 10v4M12 17h.01',
  appel: 'M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2Z',
  rapport: 'M6.5 3h11A2.5 2.5 0 0 1 20 5.5v13a2.5 2.5 0 0 1-2.5 2.5h-11A2.5 2.5 0 0 1 4 18.5v-13A2.5 2.5 0 0 1 6.5 3ZM8 8h8M8 12h8M8 16h5',
  rappel: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18ZM12 7v5l3 2',
}
// where a click on a notification leads
const LINK: Record<AppNotification['kind'], string> = { alerte: '#/accueil', appel: '#/rapports', rapport: '#/rapports', rappel: '#/accueil' }

const FILTERS = { toutes: 'Toutes', nonlues: 'Non lues', alertes: 'Alertes' } as const
type Filter = keyof typeof FILTERS

const dayLabel = (iso: string) => new Date(iso).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })
const time = (iso: string) => new Date(iso).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })

export function NotificationsPage({ items, onRead }: { items: AppNotification[]; onRead: (ids: string[]) => void }) {
  const [filter, setFilter] = useState<Filter>('toutes')
  const unread = items.filter(n => !n.read)
  const shown = items.filter(n => filter === 'toutes' || (filter === 'nonlues' ? !n.read : n.kind === 'alerte'))

  // group by day, keeping the newest-first order
  const days: { label: string; list: AppNotification[] }[] = []
  for (const n of shown) {
    const label = dayLabel(n.date)
    if (days.at(-1)?.label === label) days.at(-1)!.list.push(n)
    else days.push({ label, list: [n] })
  }

  return (
    <div className="page notifs">
      <div className="notifs-head">
        <div>
          <h1>Notifications</h1>
          <p className="page-sub">{unread.length ? `${unread.length} non lue${unread.length > 1 ? 's' : ''}` : 'Tout est lu'}</p>
        </div>
        {unread.length > 0 && <button className="btn" onClick={() => onRead(unread.map(n => n.id))}>Tout marquer comme lu</button>}
      </div>

      <div className="tabs" role="group" aria-label="Filtrer les notifications">
        {(Object.keys(FILTERS) as Filter[]).map(f => (
          <button key={f} aria-pressed={filter === f} className={filter === f ? 'on' : undefined} onClick={() => setFilter(f)}>{FILTERS[f]}</button>
        ))}
      </div>

      {days.length === 0 && <p className="muted">Aucune notification.</p>}
      {days.map(d => (
        <section key={d.label} className="notif-day">
          <h2 className="cap">{d.label}</h2>
          <ul className="glass notif-list">
            {d.list.map(n => {
              const tone = n.kind === 'alerte' && n.level ? LEVEL_KEY[n.level] : n.kind
              return (
                <li key={n.id}>
                  <a href={LINK[n.kind]} className={n.read ? 'notif' : 'notif unread'} onClick={() => !n.read && onRead([n.id])}>
                    <span className={`notif-icon ${tone}`} aria-hidden="true">
                      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round"><path d={ICON[n.kind]} /></svg>
                    </span>
                    <span className="notif-body">
                      <span className="notif-title">{n.title}{!n.read && <span className="sr-only"> (non lue)</span>}</span>
                      <span className="notif-text">{n.text}</span>
                    </span>
                    <span className="notif-time">{time(n.date)}</span>
                    {!n.read && <span className="notif-dot" aria-hidden="true" />}
                  </a>
                </li>
              )
            })}
          </ul>
        </section>
      ))}
    </div>
  )
}

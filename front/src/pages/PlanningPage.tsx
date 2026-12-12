import { useEffect, useState } from 'react'
import type { PlanningEvent } from '../types'
import { fetchPlanning } from '../api'

const WEEK = ['lun.', 'mar.', 'mer.', 'jeu.', 'ven.', 'sam.', 'dim.']
const key = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
const time = (iso: string) => new Date(iso).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }).replace(':', ' h ')
const longDay = (iso: string) => new Date(iso).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })
const KIND = { appel: 'Appel de suivi', rdv: 'Rendez-vous' } as const

export function PlanningPage({ patientId }: { patientId: string }) {
  const [events, setEvents] = useState<PlanningEvent[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [today] = useState(() => new Date())
  const [month, setMonth] = useState(() => new Date(today.getFullYear(), today.getMonth(), 1))
  const [day, setDay] = useState(key(today))
  const [adding, setAdding] = useState(false)
  useEffect(() => { fetchPlanning(patientId).then(setEvents, e => setError(String(e.message ?? e))) }, [patientId])

  if (error) return <p className="error" role="alert">{error}</p>
  if (!events) return null

  const byDay = new Map<string, PlanningEvent[]>()
  for (const e of events) { const k = e.date.slice(0, 10); byDay.set(k, [...(byDay.get(k) ?? []), e]) }
  const upcoming = events.filter(e => new Date(e.date) >= today).sort((a, b) => a.date.localeCompare(b.date)).slice(0, 5)

  // month grid starting on Monday
  const first = (month.getDay() + 6) % 7
  const cells = Array.from({ length: Math.ceil((first + new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate()) / 7) * 7 },
    (_, i) => new Date(month.getFullYear(), month.getMonth(), i - first + 1))
  const shift = (n: number) => setMonth(m => new Date(m.getFullYear(), m.getMonth() + n, 1))

  // shortcut: added events live in this page only, the backend needs a route to save them (e.g. POST …/planning)
  const add = (f: FormData) => {
    const d = String(f.get('date')), t = String(f.get('time') || '09:00'), title = String(f.get('title')).trim()
    if (!d || !title) return
    const place = String(f.get('place') ?? '').trim() || undefined
    setEvents(ev => [...ev!, { id: crypto.randomUUID(), date: `${d}T${t}:00`, kind: 'rdv', title, place }])
    setDay(d); setAdding(false)
  }

  return (
    <div className="page planning">
      <div className="notifs-head">
        <div>
          <h1>Planning</h1>
          <p className="page-sub">Appels de suivi et rendez-vous</p>
        </div>
        <button className="btn" onClick={() => setAdding(a => !a)} aria-expanded={adding}>{adding ? 'Annuler' : '+ Ajouter un rendez-vous'}</button>
      </div>

      {adding && (
        <form className="glass card add-form" action={add}>
          <label>Titre<input name="title" required placeholder="Ex. : Kinésithérapeute" /></label>
          <label>Date<input name="date" type="date" required defaultValue={day} /></label>
          <label>Heure<input name="time" type="time" defaultValue="09:00" /></label>
          <label>Lieu<input name="place" placeholder="Facultatif" /></label>
          <button className="btn primary" type="submit">Ajouter</button>
        </form>
      )}

      <div className="plan-grid">
        <section className="glass card">
          <div className="cal-head">
            <button className="close" onClick={() => shift(-1)} aria-label="Mois précédent"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m15 6-6 6 6 6" /></svg></button>
            <h2 className="cap" aria-live="polite">{month.toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' })}</h2>
            <button className="close" onClick={() => shift(1)} aria-label="Mois suivant"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m9 6 6 6-6 6" /></svg></button>
          </div>
          <div className="cal" role="grid">
            {WEEK.map(w => <span key={w} className="cal-w" role="columnheader">{w}</span>)}
            {cells.map(d => {
              const k = key(d), ev = byDay.get(k) ?? [], out = d.getMonth() !== month.getMonth()
              const kinds = new Set(ev.map(e => e.kind))
              const cls = ['cal-d', out && 'out', k === key(today) && 'today', k === day && 'on', kinds.has('appel') && 'appel', kinds.has('rdv') && 'rdv'].filter(Boolean).join(' ')
              return (
                <button key={k} role="gridcell" className={cls} aria-selected={k === day} onClick={() => setDay(k)}
                  aria-label={`${longDay(k)}${ev.length ? `, ${ev.length} événement${ev.length > 1 ? 's' : ''}` : ''}`}>
                  {d.getDate()}
                </button>
              )
            })}
          </div>
          <p className="cal-legend"><span><i className="appel" /> Appel de suivi</span><span><i className="rdv" /> Rendez-vous</span><span><i className="appel rdv" /> Les deux</span></p>
        </section>

        <div className="plan-side">
          <section className="glass card">
            <h2 className="cap">{longDay(day)}</h2>
            {(byDay.get(day) ?? []).length ? (
              <ul className="ev-list">{byDay.get(day)!.map(e => <Ev key={e.id} e={e} />)}</ul>
            ) : <p className="muted">Rien de prévu ce jour-là.</p>}
          </section>
          <section className="glass card">
            <h2>À venir</h2>
            {upcoming.length ? (
              <ul className="ev-list">{upcoming.map(e => <Ev key={e.id} e={e} withDay />)}</ul>
            ) : <p className="muted">Rien de prévu.</p>}
          </section>
        </div>
      </div>
    </div>
  )
}

function Ev({ e, withDay }: { e: PlanningEvent; withDay?: boolean }) {
  return (
    <li className={`ev ${e.kind}`}>
      <span className="ev-time">{withDay && <span className="cap">{longDay(e.date)} · </span>}{time(e.date)}</span>
      <span className="ev-title">{e.title}</span>
      {(e.place || e.kind === 'rdv') && <span className="muted">{e.place ?? KIND[e.kind]}</span>}
    </li>
  )
}

import { useEffect, useState } from 'react'
import type { DomainId, Reports } from '../types'
import { fetchReports } from '../api'
import { DOMAIN_ICON, DOMAIN_NAMES, LEVEL_KEY, LEVEL_LABEL } from '../domains'

const day = (iso: string) => new Date(iso).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' })
const longDay = (iso: string) => new Date(iso).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })
const DOMAINS = Object.keys(DOMAIN_NAMES) as DomainId[]
const AI_NOTE = (what: string) => `Rédigé par une IA à partir ${what} : peut contenir des erreurs, ne remplace pas l’avis d’un médecin.`

export function ReportsPage({ patientId, name }: { patientId: string; name: string }) {
  const [r, setR] = useState<Reports | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [pick, setPick] = useState<string | null>(null)
  useEffect(() => { fetchReports(patientId).then(setR, e => setError(String(e.message ?? e))) }, [patientId])

  if (error) return <p className="error" role="alert">{error}</p>
  if (!r) return null
  if (!r.calls.length) return <div className="page"><h1>Rapports</h1><p className="muted">Aucun appel pour l’instant.</p></div>
  const call = r.calls.find(c => c.id === pick) ?? r.calls[r.calls.length - 1] // latest call by default

  return (
    <div className="page reports">
      <h1>Rapports</h1>
      <p className="page-sub">{r.calls.length} appels du {day(r.calls[0].date)} au {day(r.calls[r.calls.length - 1].date)}</p>

      <section className="glass card">
        <h2>Évolution appel par appel</h2>
        <div className="evo" role="table" aria-label="Niveau de chaque domaine à chaque appel">
          <div role="row" className="evo-row">
            <span role="columnheader" className="evo-name" />
            {r.calls.map(c => (
              <span role="columnheader" key={c.id}>
                <button className={c.id === call.id ? 'evo-day on' : 'evo-day'} aria-pressed={c.id === call.id} onClick={() => setPick(c.id)}>{day(c.date)}</button>
              </span>
            ))}
          </div>
          {DOMAINS.map(d => (
            <div role="row" className="evo-row" key={d}>
              <span role="rowheader" className="evo-name">
                <svg width="20" height="20" viewBox="0 0 24 24" fill={d === 'nutrition' ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={DOMAIN_ICON[d]} /></svg>
                {DOMAIN_NAMES[d]}
              </span>
              {r.calls.map(c => (
                <span role="cell" key={c.id} className={c.id === call.id ? 'evo-cell on' : 'evo-cell'}>
                  <span className={`evo-dot ${LEVEL_KEY[c.levels[d]]}`}>{LEVEL_LABEL[c.levels[d]]}</span>
                </span>
              ))}
            </div>
          ))}
        </div>
      </section>

      <div className="call-grid">
        <section className="glass card">
          <h2>Rapport de l’IA · <span className="cap">{longDay(call.date)}</span></h2>
          <p className="muted">Appel de {call.durationMin} min</p>
          <p className="ai-summary">{call.ai.summary}</p>
          <ul className="ai-points">{call.ai.points.map(p => <li key={p}>{p}</li>)}</ul>
          <p className="ai-note">{AI_NOTE('de l’appel')}</p>
        </section>

        <section className="glass card">
          <h2>Transcription</h2>
          <ol className="transcript" aria-label={`Transcription de l’appel du ${longDay(call.date)}`}>
            {call.transcript.map((l, i) => (
              <li key={i} className={l.who}>
                <span className="who">{l.who === 'agent' ? 'Assistante' : name}</span>
                {l.text}
              </li>
            ))}
          </ol>
        </section>
      </div>

      {r.global && <section className="glass card global">
        <h2>Rapport global de l’IA</h2>
        <p className="muted">Sur l’ensemble des appels · mis à jour le {longDay(r.global.updatedAt)}</p>
        <p className="ai-summary">{r.global.summary}</p>
        <ul className="ai-points">{r.global.points.map(p => <li key={p}>{p}</li>)}</ul>
        <p className="ai-note">{AI_NOTE('des appels')}</p>
      </section>}
    </div>
  )
}

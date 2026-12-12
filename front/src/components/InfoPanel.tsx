import type { Dashboard, DomainId } from '../types'
import { DOMAIN_ICON, DOMAIN_NAMES, LEVEL_KEY, LEVEL_LABEL, summarize } from '../domains'


const fmtDay = (iso: string) => new Date(iso).toLocaleDateString('fr-FR', { weekday: 'short', day: 'numeric', month: 'short' })
const fmtNext = (iso: string) => {
  const d = new Date(iso)
  return `${d.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })} à ${d.getHours()} h${d.getMinutes() ? String(d.getMinutes()).padStart(2, '0') : ''}`
}

interface Props { data: Dashboard; selected: DomainId | null; onSelect: (id: DomainId | null) => void }

export function InfoPanel({ data, selected, onSelect }: Props) {
  const sum = summarize(data.domains)
  return (
    <section className="panel" aria-label={`Suivi de ${data.patient.firstName} ${data.patient.lastName}`}>
      <div className="glass summary">
        <span className={`ring ${LEVEL_KEY[sum.level]}`} aria-hidden="true">
          <svg width="38" height="38" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round">
            <path d={sum.level ? 'M12 6.5v7M12 17.5h.01' : 'm5 12.5 4.5 4.5L19 7.5'} />
          </svg>
        </span>
        <div>
          <div className="muted">État global</div>
          <div className={`headline ${LEVEL_KEY[sum.level]}`}>{sum.title}</div>
          <div className="muted">{sum.sub}</div>
        </div>
      </div>

      <div className="glass changes">
        <div className="changes-head">
          <h2>
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m3 17 6-6 4 4 8-8M15 7h6v6" /></svg>
            Qu'est-ce qui a changé ?
          </h2>
          <span className="muted small">5 derniers appels</span>
        </div>
        <div className="rows">
          {data.domains.map(d => {
            const on = d.id === selected
            return (
              <button key={d.id} className={on ? 'row on' : 'row'} aria-expanded={on} onClick={() => onSelect(on ? null : d.id)}>
                <span className="row-main">
                  <svg className="icon" width="24" height="24" viewBox="0 0 24 24" fill={d.id === 'nutrition' ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={DOMAIN_ICON[d.id]} /></svg>
                  <span className="name">{DOMAIN_NAMES[d.id]}</span>
                  <span className={`status ${LEVEL_KEY[d.level]}`}>{LEVEL_LABEL[d.level]}</span>
                  <svg className={on ? 'chev on' : 'chev'} width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m9 6 6 6-6 6" /></svg>
                </span>
                {d.level > 0 && d.note && <span className="note">{d.note}</span>}
              </button>
            )
          })}
        </div>
      </div>

      <div className="glass call">
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1.9.4 1.8.7 2.7a2 2 0 0 1-.5 2.1L8 9.8a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.7.7a2 2 0 0 1 1.7 2Z" /></svg>
        <span>
          Dernier appel {fmtDay(data.lastCall.date)}
          {data.nextCall && <> · Prochain appel <strong>{fmtNext(data.nextCall)}</strong></>}
        </span>
      </div>
      <p className="disclaimer">Signale des changements, ne pose pas de diagnostic. Les zones du cerveau sont symboliques.</p>
    </section>
  )
}

import type { DomainStatus } from '../types'
import { DOMAIN_ICON, DOMAIN_NAMES, LEVEL_KEY, LEVEL_LABEL } from '../domains'

const fmtShort = (iso: string) => new Date(iso).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' })

/** Large panel over the left side: one domain and a bar chart of its last 5 calls. */
export function DomainDetail({ domain, onClose }: { domain: DomainStatus; onClose: () => void }) {
  const calls = domain.history.slice(-5)
  return (
    <section className="glass detail" aria-label={`Détail : ${DOMAIN_NAMES[domain.id]}`}>
      <div className="detail-head">
        <span className="detail-icon">
          <svg width="32" height="32" viewBox="0 0 24 24" fill={domain.id === 'nutrition' ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={DOMAIN_ICON[domain.id]} /></svg>
        </span>
        <div>
          <h2>{DOMAIN_NAMES[domain.id]}</h2>
          <div className={`status ${LEVEL_KEY[domain.level]}`}>{LEVEL_LABEL[domain.level]}</div>
        </div>
        <button className="close" onClick={onClose} aria-label="Fermer le détail">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" /></svg>
        </button>
      </div>
      {domain.note && <p className="detail-note">{domain.note}</p>}

      <h3 className="detail-title">Les 5 derniers appels</h3>
      <div className="chart">
        <div className="chart-y" aria-hidden="true">
          <span style={{ top: 0 }}>Urgent</span><span style={{ top: '33.33%' }}>À surveiller</span><span style={{ top: '66.67%' }}>Stable</span>
        </div>
        <ol className="chart-bars">
          <span className="chart-grid" aria-hidden="true"><i style={{ top: 0 }} /><i style={{ top: '33.33%' }} /><i style={{ top: '66.67%' }} /><i className="base" /></span>
          {calls.map(c => (
            <li key={c.date}>
              <span className="track"><span className={`bar ${LEVEL_KEY[c.level]}`} style={{ height: `${[33.33, 66.67, 100][c.level]}%` }} /></span>
              <span className="date">{fmtShort(c.date)}</span>
              <span className="sr-only">: {LEVEL_LABEL[c.level]}</span>
            </li>
          ))}
        </ol>
      </div>
    </section>
  )
}

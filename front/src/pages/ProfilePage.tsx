import { useEffect, useState } from 'react'
import type { Profile } from '../types'
import { fetchProfile } from '../api'

const STATUS = {
  principal: 'Aidant principal',
  urgence: 'Contact d’urgence',
  proche: 'Proche',
} as const

const fmtDate = (iso: string) => new Date(iso).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' })
const ageOf = (iso: string) => {
  const b = new Date(iso), n = new Date()
  return n.getFullYear() - b.getFullYear() - (n < new Date(n.getFullYear(), b.getMonth(), b.getDate()) ? 1 : 0)
}
const tel = (phone: string) => `tel:${phone.replace(/\s/g, '')}`

type Tab = 'infos' | 'proches'

export function ProfilePage({ patientId }: { patientId: string }) {
  const [p, setP] = useState<Profile | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [tab, setTab] = useState<Tab>('infos')
  useEffect(() => { fetchProfile(patientId).then(setP, e => setError(String(e.message ?? e))) }, [patientId])

  if (error) return <p className="error" role="alert">{error}</p>
  if (!p) return null
  const { person, medical } = p

  // arrow keys move between tabs (WAI-ARIA tabs pattern)
  const onKey = (e: React.KeyboardEvent) => {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return
    const next: Tab = tab === 'infos' ? 'proches' : 'infos'
    setTab(next); document.getElementById(`tab-${next}`)?.focus()
  }

  return (
    <div className="page">
      <header className="page-head">
        <span className="avatar" aria-hidden="true">{person.firstName[0]}{person.lastName[0]}</span>
        <div>
          <h1>{person.firstName} {person.lastName}</h1>
          <p>{ageOf(person.birthDate)} ans · {person.address.split(',').pop()?.trim()}</p>
        </div>
      </header>

      <div className="tabs" role="tablist" aria-label="Profil" onKeyDown={onKey}>
        {(['infos', 'proches'] as Tab[]).map(t => (
          <button key={t} id={`tab-${t}`} role="tab" aria-selected={tab === t} aria-controls={`panel-${t}`} tabIndex={tab === t ? 0 : -1} onClick={() => setTab(t)}>
            {t === 'infos' ? 'Informations' : `Proches (${p.relatives.length})`}
          </button>
        ))}
      </div>

      {tab === 'infos' ? (
        <div id="panel-infos" role="tabpanel" aria-labelledby="tab-infos" className="cards">
          <section className="glass card">
            <h2>Informations personnelles</h2>
            <dl className="facts">
              <dt>Nom</dt><dd>{person.firstName} {person.lastName}</dd>
              <dt>Naissance</dt><dd>{fmtDate(person.birthDate)}</dd>
              <dt>Adresse</dt><dd>{person.address}</dd>
              <dt>Téléphone</dt><dd><a href={tel(person.phone)}>{person.phone}</a></dd>
            </dl>
          </section>

          <section className="glass card">
            <h2>Santé</h2>
            <dl className="facts">
              <dt>Médecin traitant</dt><dd>{medical.doctor.name}<br /><a href={tel(medical.doctor.phone)}>{medical.doctor.phone}</a></dd>
              <dt>Pathologies</dt><dd>{medical.conditions.length ? <ul className="chips">{medical.conditions.map(c => <li key={c}>{c}</li>)}</ul> : 'Aucune connue'}</dd>
              <dt>Allergies</dt><dd>{medical.allergies.length ? <ul className="chips warn">{medical.allergies.map(c => <li key={c}>{c}</li>)}</ul> : 'Aucune connue'}</dd>
              {medical.notes && <><dt>Notes</dt><dd>{medical.notes}</dd></>}
            </dl>
          </section>

          <section className="glass card wide">
            <h2>Traitements en cours</h2>
            {p.treatments.length ? (
              <ul className="meds">
                {p.treatments.map(m => (
                  <li key={m.name}>
                    <span className="med-name">{m.name} <span className="med-dose">{m.dose}</span></span>
                    <span>{m.schedule}</span>
                    {m.reason && <span className="med-reason">{m.reason}</span>}
                  </li>
                ))}
              </ul>
            ) : <p className="muted">Aucun traitement en cours.</p>}
          </section>
        </div>
      ) : (
        <div id="panel-proches" role="tabpanel" aria-labelledby="tab-proches" className="cards">
          {p.relatives.map(r => (
            <section key={r.name} className="glass card relative">
              <div className="rel-head">
                <span className="avatar small" aria-hidden="true">{r.name.split(' ').map(w => w[0]).join('')}</span>
                <div>
                  <h2>{r.name}</h2>
                  <p className="muted">{r.relation}</p>
                </div>
                <span className={`rel-status ${r.status}`}>{STATUS[r.status]}</span>
              </div>
              <p className="muted">{r.alerts ? 'Reçoit les alertes du suivi' : 'Ne reçoit pas les alertes'}</p>
              <div className="rel-actions">
                <a className="btn" href={tel(r.phone)}>Appeler · {r.phone}</a>
                {r.email && <a className="btn" href={`mailto:${r.email}`}>Écrire un e-mail</a>}
              </div>
            </section>
          ))}
        </div>
      )}
    </div>
  )
}

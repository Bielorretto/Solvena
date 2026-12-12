import { useState } from 'react'

const DEFAULTS = {
  frequency: '2w', day: 'mardi', time: '10:00',
  smsUrgent: true, mailAlerts: true, newReport: true, reminder: true,
  shareAlerts: true, shareMedical: false, shareTranscripts: false,
}
type Settings = typeof DEFAULTS
type Toggle = { [K in keyof Settings]: Settings[K] extends boolean ? K : never }[keyof Settings]

// shortcut: saved in this browser only (localStorage); the backend needs a route to store them (e.g. PUT …/settings)
const STORE = 'caremind-settings'
const load = (): Settings => { try { return { ...DEFAULTS, ...JSON.parse(localStorage.getItem(STORE) ?? '{}') } } catch { return DEFAULTS } }

function Switch({ k, label, hint, on, flip }: { k: Toggle; label: string; hint?: string; on: boolean; flip: () => void }) {
  return (
    <div className="set-row">
      <span><span className="set-label" id={`lbl-${k}`}>{label}</span>{hint && <span className="muted">{hint}</span>}</span>
      <button role="switch" aria-checked={on} aria-labelledby={`lbl-${k}`} className="switch" onClick={flip}><i /></button>
    </div>
  )
}

export function SettingsPage({ name }: { name: string }) {
  const [s, setS] = useState(load)
  const [saved, setSaved] = useState(false)
  const set = <K extends keyof Settings>(k: K, v: Settings[K]) => { setS(o => ({ ...o, [k]: v })); setSaved(false) }
  const sw = (k: Toggle) => ({ k, on: s[k], flip: () => set(k, !s[k]) })

  return (
    <div className="page settings">
      <div className="notifs-head">
        <div>
          <h1>Paramètres</h1>
          <p className="page-sub">Suivi de {name}</p>
        </div>
        <span className="save">
          {saved && <span className="saved" role="status">Enregistré ✓</span>}
          <button className="btn primary" onClick={() => { localStorage.setItem(STORE, JSON.stringify(s)); setSaved(true) }}>Enregistrer</button>
        </span>
      </div>

      <div className="cards set-cards">
        <section className="glass card">
          <h2>Appels de suivi</h2>
          <div className="set-row">
            <label className="set-label" htmlFor="freq">Fréquence</label>
            <select id="freq" value={s.frequency} onChange={e => set('frequency', e.target.value)}>
              <option value="1w">Chaque semaine</option><option value="2w">Toutes les 2 semaines</option><option value="4w">Toutes les 4 semaines</option>
            </select>
          </div>
          <div className="set-row">
            <label className="set-label" htmlFor="day">Jour</label>
            <select id="day" value={s.day} onChange={e => set('day', e.target.value)}>
              {['lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'].map(d => <option key={d} value={d}>{d[0].toUpperCase() + d.slice(1)}</option>)}
            </select>
          </div>
          <div className="set-row">
            <label className="set-label" htmlFor="hour">Heure</label>
            <input id="hour" type="time" value={s.time} onChange={e => set('time', e.target.value)} />
          </div>
        </section>

        <section className="glass card">
          <h2>Notifications</h2>
          <Switch {...sw('smsUrgent')} label="Alertes urgentes par SMS" />
          <Switch {...sw('mailAlerts')} label="Toutes les alertes par e-mail" />
          <Switch {...sw('newReport')} label="Nouveau rapport après chaque appel" />
          <Switch {...sw('reminder')} label="Rappel la veille d’un appel" />
        </section>

        <section className="glass card wide">
          <h2>Partage avec les proches</h2>
          <p className="muted set-intro">Ces choix appartiennent à {name} : ce qui est partagé avec la famille doit avoir son accord.</p>
          <Switch {...sw('shareAlerts')} label="Les proches reçoivent les alertes" hint="Niveau Urgent ou À surveiller, avec une phrase d’explication" />
          <Switch {...sw('shareMedical')} label="Les proches voient les informations médicales" hint="Pathologies, allergies et traitements du profil" />
          <Switch {...sw('shareTranscripts')} label="Les proches voient les transcriptions des appels" hint="Sinon, ils ne voient que les rapports de l’IA" />
        </section>
      </div>
    </div>
  )
}

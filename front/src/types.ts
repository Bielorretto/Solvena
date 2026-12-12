// Data contract between the voice agent backend and this dashboard.
// The backend returns one `Dashboard` per patient (see src/data/jeanne.json for an example).

export type DomainId = 'mobilite' | 'cognition' | 'audition' | 'vision' | 'humeur' | 'nutrition'

/** 0 = stable, 1 = à surveiller, 2 = urgent */
export type Level = 0 | 1 | 2

export interface DomainStatus {
  id: DomainId
  level: Level
  /** Result of the last calls, oldest first (the dashboard shows the last 5). */
  history: { date: string; level: Level }[] // date: ISO
  /** One short sentence for the family, only when level > 0. */
  note?: string
}

export interface Dashboard {
  patient: { id: string; firstName: string; lastName: string; age: number; city: string }
  lastCall: { date: string; durationMin: number } // ISO date
  nextCall: string | null // ISO date-time
  domains: DomainStatus[]
}

/** Profile page: identity, health and close relatives. Route: GET {API}/patients/{id}/profile */
export interface Profile {
  person: { firstName: string; lastName: string; birthDate: string; address: string; phone: string } // birthDate: ISO
  medical: {
    doctor: { name: string; phone: string }
    conditions: string[]
    allergies: string[]
    notes?: string
  }
  treatments: { name: string; dose: string; schedule: string; reason?: string }[]
  /** status: "principal" = aidant principal, "urgence" = contact d'urgence, "proche" = autre proche */
  relatives: { name: string; relation: string; status: 'principal' | 'urgence' | 'proche'; phone: string; email?: string; alerts: boolean }[]
}

/** Reports page. Route: GET {API}/patients/{id}/reports */
export interface CallReport {
  id: string
  date: string // ISO date-time
  durationMin: number
  /** level of each domain at this call */
  levels: Record<DomainId, Level>
  /** AI summary of this call */
  ai: { summary: string; points: string[] }
  transcript: { who: 'agent' | 'patient'; text: string }[]
}
export interface Reports {
  calls: CallReport[] // oldest first
  /** AI summary across all calls */
  global: { updatedAt: string; summary: string; points: string[] } | null // null: no overall report yet
}

/** Notifications page. Route: GET {API}/patients/{id}/notifications (newest first) */
export interface AppNotification {
  id: string
  date: string // ISO date-time
  kind: 'alerte' | 'appel' | 'rapport' | 'rappel'
  level?: Level // for alerts
  title: string
  text: string
  read: boolean
}

/** Planning page. Route: GET {API}/patients/{id}/planning */
export interface PlanningEvent {
  id: string
  date: string // ISO date-time
  kind: 'appel' | 'rdv'
  title: string
  place?: string
}

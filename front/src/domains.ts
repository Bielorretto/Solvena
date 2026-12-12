import type { DomainId, DomainStatus, Level } from './types'

export const DOMAIN_ICON: Record<DomainId, string> = {
  mobilite: 'M13.5 4.5a1.5 1.5 0 1 0 0-.01M9 21l2.5-6 2.5 2.5V21M7.5 12.5l2.5-4.5 3.5.5 2 3 3 1M10 8l-2.5 5',
  cognition: 'M9 4.5a3 3 0 0 0-3 3 3 3 0 0 0-1.5 5.3A3 3 0 0 0 7 17.5a2.5 2.5 0 0 0 5 .5V5.5a2.5 2.5 0 0 0-3-1ZM15 4.5a3 3 0 0 1 3 3 3 3 0 0 1 1.5 5.3 3 3 0 0 1-2.5 4.7 2.5 2.5 0 0 1-5 .5M9 10h1.5M14 12.5h1.5M9 14.5h1',
  audition: 'M6 8.5a6 6 0 1 1 12 0c0 3.5-3 4.5-3 7.5a3 3 0 0 1-6 0M9.5 8.5a2.5 2.5 0 0 1 5 0',
  vision: 'M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12ZM12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6Z',
  humeur: 'M12 21.5a9.5 9.5 0 1 0 0-19 9.5 9.5 0 0 0 0 19ZM8 14s1.5 2 4 2 4-2 4-2M9 9.5h.01M15 9.5h.01',
  nutrition: 'M12 7.5c-1.6-1.8-7-2.2-7 3.5 0 4.5 3 10 5 10 1 0 1.4-.5 2-.5s1 .5 2 .5c2 0 5-5.5 5-10 0-5.7-5.4-5.3-7-3.5ZM12 7.5c0-2 1-3.5 3-4.5',
}

export const DOMAIN_NAMES: Record<DomainId, string> = {
  mobilite: 'Mobilité', cognition: 'Mémoire', audition: 'Audition',
  vision: 'Vision', humeur: 'Humeur', nutrition: 'Nutrition',
}

export const LEVEL_LABEL: Record<Level, string> = { 0: 'Stable', 1: 'À surveiller', 2: 'Urgent' }
export const LEVEL_KEY: Record<Level, 'stable' | 'watch' | 'urgent'> = { 0: 'stable', 1: 'watch', 2: 'urgent' }

/** Headline for the "État global" card. */
export function summarize(domains: DomainStatus[]) {
  const urgent = domains.filter(d => d.level === 2).length
  const watch = domains.filter(d => d.level === 1).length
  const ok = domains.length - urgent - watch
  const level: Level = urgent ? 2 : watch ? 1 : 0
  const title = urgent ? `${urgent} ${urgent > 1 ? 'points urgents' : 'point urgent'}`
    : watch ? `${watch} à surveiller` : 'Tout va bien'
  const sub = [urgent && watch ? `${watch} à surveiller` : '', `${ok} ${ok > 1 ? 'domaines stables' : 'domaine stable'}`]
    .filter(Boolean).join(' · ')
  return { level, title, sub }
}

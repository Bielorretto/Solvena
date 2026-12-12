import { PAGES, type Page } from '../routes'

const ICONS: Record<(typeof PAGES)[Page], string> = {
  Accueil: 'M3 11 12 4l9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1Z',
  Profil: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8ZM4 21a8 8 0 0 1 16 0',
  Rapports: 'M6.5 3h11A2.5 2.5 0 0 1 20 5.5v13a2.5 2.5 0 0 1-2.5 2.5h-11A2.5 2.5 0 0 1 4 18.5v-13A2.5 2.5 0 0 1 6.5 3ZM8 11h2M14 11h2M8 15h2M14 15h2',
  Planning: 'M7 3v3M17 3v3M4 9h16M5.5 5h13A1.5 1.5 0 0 1 20 6.5v12a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 18.5v-12A1.5 1.5 0 0 1 5.5 5ZM8 13h2M14 13h2M8 17h2',
  Notifications: 'M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9M10.3 21a1.94 1.94 0 0 0 3.4 0',
  Paramètres: 'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6ZM12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M4.9 19.1 7 17M17 7l2.1-2.1',
  Aide: 'M12 21.5a9.5 9.5 0 1 0 0-19 9.5 9.5 0 0 0 0 19ZM9.5 9a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .9-1 1.6v.6M12 17h.01',
}

export function Sidebar({ open, onToggle, unread, page }: { open: boolean; onToggle: () => void; unread: number; page: Page }) {
  return (
    <>
      <button className="burger" onClick={onToggle} aria-label={open ? 'Fermer le menu' : 'Ouvrir le menu'} aria-expanded={open} aria-controls="menu">
        <span /><span /><span />
      </button>
      {open && <div className="scrim" onClick={onToggle} aria-hidden="true" />}
      <aside id="menu" className={open ? 'menu open' : 'menu'} inert={!open}>
        <div className="logo">
          <img src="/logo-corail.svg" width="88" height="88" alt="" />
          <span>Solvena</span>
        </div>
        <nav aria-label="Navigation principale">
          {(Object.keys(PAGES) as Page[]).map(id => (
            <a key={id} href={`#/${id}`} onClick={onToggle} className={id === page ? 'active' : undefined} aria-current={id === page ? 'page' : undefined}>
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={ICONS[PAGES[id]]} /></svg>
              {PAGES[id]}
              {id === 'notifications' && unread > 0 && <span className="badge" aria-label={`${unread} non lues`}>{unread}</span>}
            </a>
          ))}
        </nav>
        <a href="#/deconnexion" onClick={onToggle} className="logout">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M14 4h4a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-4M9 16l-4-4 4-4M5 12h11" /></svg>
          Se déconnecter
        </a>
      </aside>
    </>
  )
}

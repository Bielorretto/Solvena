import { useEffect, useRef, useState } from 'react'
import type { Page } from '../routes'

type Proposal = { name: string; question: string; alert: string; frequency: string; status: 'pending' | 'validated' }
type Msg = { id: number; from: 'ai' | 'user'; text: string; proposal?: Proposal }

// questions offered at the start, depending on the page the user is on
const SUGGEST: Partial<Record<Page, string[]>> = {
  accueil: ['Pourquoi la mobilité est urgente ?', 'Que dois-je faire maintenant ?', 'Explique-moi les couleurs'],
  rapports: ['Résume le dernier appel simplement', 'Qu’est-ce qui a changé en deux mois ?'],
  profil: ['Ses traitements expliqués simplement', 'Qui est prévenu en cas d’alerte ?'],
  planning: ['Quel est le prochain rendez-vous ?', 'Que demander au médecin le 15 décembre ?'],
}
const DOCTOR = 'Ajouter un test de fluence verbale'

/**
 * shortcut: canned demo answers so the interface can be tried; replace with a call to the
 * backend AI (e.g. POST …/patients/{id}/chat with the page as context) when it exists.
 */
function demoReply(q: string, name: string): Omit<Msg, 'id' | 'from'> {
  const t = q.toLowerCase()
  if (/\btest|fluence|ajoute/.test(t)) return {
    text: 'Voici le test que je propose d’ajouter aux appels. Il ne sera utilisé qu’après votre validation.',
    proposal: { name: 'Fluence verbale', question: `Demander à ${name} de citer le plus d’animaux possible en 1 minute.`, alert: 'À surveiller si moins de 15, Urgent si moins de 10.', frequency: 'À chaque appel', status: 'pending' },
  }
  if (/mobilit|urgent|lever|chute/.test(t)) return { text: `Au dernier appel, ${name} n’a pas réussi à se lever de sa chaise sans s’appuyer, et elle sort moins depuis sa chute de mi-novembre. C’est ce changement rapide qui fait passer la mobilité en « Urgent ». Ce n’est pas un diagnostic : c’est un signal pour en parler vite à son médecin traitant.` }
  if (/faire|conseil|maintenant/.test(t)) return { text: `1. Prévenez son médecin traitant, le Dr Bernard : elle la voit déjà le 15 décembre, c’est le bon moment pour parler de la chute.\n2. Passez la voir si vous pouvez : vérifiez les tapis, l’éclairage et ce qui pourrait la faire tomber.\n3. En cas de chute avec douleur ou si elle ne peut pas se relever, appelez le 15.` }
  if (/couleur/.test(t)) return { text: 'Vert « Stable » : rien de nouveau. Orange « À surveiller » : un changement est apparu, on le suit aux prochains appels. Rouge « Urgent » : un changement important, à signaler rapidement au médecin.' }
  if (/résum|appel|rapport|changé/.test(t)) return { text: `En deux mois, ${name} est passée d’un état stable à une baisse de la mobilité, surtout depuis sa chute. Elle retient 2 mots sur 3 au lieu de 3 et fait un peu plus répéter. Le moral, l’appétit et la vue restent bons.` }
  if (/traitement|médicament/.test(t)) return { text: 'Elle prend trois médicaments : l’Amlodipine le matin pour la tension, la Metformine matin et soir pour le diabète, et du Paracétamol seulement en cas de douleur au genou (3 par jour au maximum).' }
  if (/rendez|médecin|planning|demander/.test(t)) return { text: 'Prochain rendez-vous : consultation avec le Dr Claire Bernard, mardi 15 décembre à 14 h 30. Vous pouvez lui parler de la chute, de la difficulté à se lever et lui demander si de la kinésithérapie serait utile.' }
  if (/prévenu|alerte|proche/.test(t)) return { text: 'Sophie (sa fille, aidante principale) et Paul (son fils, contact d’urgence) reçoivent les alertes. Lucie, sa voisine, ne les reçoit pas. Cela se règle dans Paramètres.' }
  return { text: 'Je suis encore en version de démonstration : je ne sais répondre qu’à quelques questions. Essayez l’une des suggestions.' }
}

export function ChatBot({ page, name }: { page: Page; name: string }) {
  const [open, setOpen] = useState(false)
  const [msgs, setMsgs] = useState<Msg[]>([])
  const [typing, setTyping] = useState(false)
  const [draft, setDraft] = useState('')
  const list = useRef<HTMLDivElement>(null)
  const input = useRef<HTMLTextAreaElement>(null)
  const nextId = useRef(1)

  useEffect(() => { list.current?.scrollTo({ top: list.current.scrollHeight, behavior: 'smooth' }) }, [msgs, typing])
  useEffect(() => {
    if (!open) return
    input.current?.focus()
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false) }
    addEventListener('keydown', esc)
    return () => removeEventListener('keydown', esc)
  }, [open])

  const send = (text: string) => {
    const q = text.trim()
    if (!q || typing) return
    setMsgs(m => [...m, { id: nextId.current++, from: 'user', text: q }])
    setDraft(''); setTyping(true)
    setTimeout(() => {
      setMsgs(m => [...m, { id: nextId.current++, from: 'ai', ...demoReply(q, name) }])
      setTyping(false)
    }, 900)
  }
  const validate = (id: number) => {
    setMsgs(m => [...m.map(x => (x.id === id && x.proposal ? { ...x, proposal: { ...x.proposal, status: 'validated' as const } } : x)),
      { id: nextId.current++, from: 'ai', text: 'C’est validé : ce test sera posé à partir du prochain appel.' }])
  }

  const suggestions = [...(SUGGEST[page] ?? SUGGEST.accueil!), DOCTOR]

  return (
    <>
      <button className={open ? 'orb hidden' : 'orb'} onClick={() => setOpen(true)} aria-label="Discuter avec l’assistant IA" aria-expanded={open} aria-controls="chat">
        
      </button>

      <section id="chat" className={open ? 'chat open' : 'chat'} aria-label="Assistant IA" inert={!open}>
        <header className="chat-head">
          <span className="orb small" aria-hidden="true"></span>
          <div>
            <h2>Assistant Solvena</h2>
            <p>Répond à partir des appels et du dossier de {name}</p>
          </div>
          <button className="close" onClick={() => setOpen(false)} aria-label="Fermer l’assistant">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" /></svg>
          </button>
        </header>

        <div className="chat-list" ref={list} aria-live="polite">
          {msgs.length === 0 && (
            <div className="chat-hello">
              <p className="chat-hi">Bonjour 👋</p>
              <p>Posez-moi vos questions sur le suivi de {name} : je vous réponds simplement, avec ses données. Vous pouvez aussi me demander d’ajouter un test aux appels.</p>
            </div>
          )}
          {msgs.map(m => (
            <div key={m.id} className={`msg ${m.from}`}>
              <p>{m.text}</p>
              {m.proposal && (
                <div className="proposal">
                  <span className="proposal-tag">Proposition de test</span>
                  <h3>{m.proposal.name}</h3>
                  <dl>
                    <dt>Question posée</dt><dd>{m.proposal.question}</dd>
                    <dt>Alerte</dt><dd>{m.proposal.alert}</dd>
                    <dt>Fréquence</dt><dd>{m.proposal.frequency}</dd>
                  </dl>
                  {m.proposal.status === 'pending' ? (
                    <div className="rel-actions">
                      <button className="btn primary" onClick={() => validate(m.id)}>Valider</button>
                      <button className="btn" onClick={() => { setDraft('Modifie le test : '); input.current?.focus() }}>Modifier</button>
                    </div>
                  ) : <p className="proposal-ok">✓ Validé par le médecin</p>}
                </div>
              )}
            </div>
          ))}
          {typing && <div className="msg ai typing" aria-label="L’assistant écrit"><i /><i /><i /></div>}
        </div>

        {msgs.length === 0 && (
          <div className="chips-row">
            {suggestions.map(s => <button key={s} className="sugg" onClick={() => send(s)}>{s}</button>)}
          </div>
        )}

        <form className="chat-input" onSubmit={e => { e.preventDefault(); send(draft) }}>
          <textarea ref={input} rows={1} value={draft} placeholder="Écrivez votre question…" aria-label="Votre message"
            onChange={e => setDraft(e.target.value)}
            onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(draft) } }} />
          <button type="submit" className="send" aria-label="Envoyer" disabled={!draft.trim() || typing}>
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 19V5M5 12l7-7 7 7" /></svg>
          </button>
        </form>
        <p className="chat-note">L’IA peut se tromper et ne remplace pas un médecin. En cas d’urgence, appelez le 15.</p>
      </section>
    </>
  )
}

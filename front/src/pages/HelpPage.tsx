const FAQ: [string, string][] = [
  ['Comment se passent les appels ?', 'Une assistante vocale appelle la personne suivie à la fréquence choisie dans les Paramètres. Pendant environ 5 à 10 minutes, elle pose des questions simples inspirées du dépistage ICOPE de l’OMS : mémoire, mobilité, vue, audition, humeur et alimentation.'],
  ['Que veulent dire les couleurs ?', 'Vert « Stable » : rien de nouveau. Orange « À surveiller » : un changement est apparu, à suivre lors des prochains appels. Rouge « Urgent » : un changement important, à signaler rapidement au médecin traitant.'],
  ['Est-ce un diagnostic médical ?', 'Non. Solvena repère des changements dans la vie quotidienne et vous aide à en parler au médecin. Seul un professionnel de santé peut poser un diagnostic.'],
  ['À quoi sert le cerveau de l’accueil ?', 'C’est une représentation symbolique : les zones colorées correspondent aux domaines en alerte. Cliquez sur une partie du cerveau pour découvrir à quoi elle sert.'],
  ['Qui peut voir les informations ?', 'La personne suivie choisit ce qu’elle partage avec ses proches dans Paramètres › Partage avec les proches. Les informations médicales et les transcriptions ne sont pas partagées par défaut.'],
  ['Comment changer le jour ou l’heure des appels ?', 'Dans Paramètres › Appels de suivi, puis cliquez sur « Enregistrer ».'],
  ['Les rapports de l’IA sont-ils fiables ?', 'Ils résument les appels et peuvent contenir des erreurs. En cas de doute, la transcription complète de chaque appel est disponible dans Rapports.'],
]

// shortcut: placeholder support address, replace with the real one before launch
const SUPPORT_MAIL = 'support@solvena.example'

export function HelpPage() {
  return (
    <div className="page help">
      <h1>Aide</h1>
      <p className="page-sub">Questions fréquentes et contacts</p>

      <section className="glass card urgent-box" aria-labelledby="urg">
        <h2 id="urg">En cas d’urgence, n’attendez pas l’application</h2>
        <div className="urg-nums">
          <a href="tel:15"><b>15</b> SAMU</a>
          <a href="tel:112"><b>112</b> Urgences (Europe)</a>
          <a href="sms:114"><b>114</b> Par SMS (personnes sourdes ou malentendantes)</a>
        </div>
      </section>

      <section className="glass card faq">
        <h2>Questions fréquentes</h2>
        {FAQ.map(([q, a]) => (
          <details key={q}>
            <summary>{q}</summary>
            <p>{a}</p>
          </details>
        ))}
      </section>

      <section className="glass card">
        <h2>Nous contacter</h2>
        <p className="muted">Une question sur l’application ou un problème avec un appel ?</p>
        <div className="rel-actions"><a className="btn" href={`mailto:${SUPPORT_MAIL}`}>Écrire au support</a></div>
      </section>
    </div>
  )
}

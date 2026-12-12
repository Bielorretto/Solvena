// Le programme qui pilote l'appel peut écouter solvena:chaise sans recevoir d'image.
export function suiviAppel(envoyer=detail=>window.dispatchEvent(new CustomEvent('solvena:chaise',{detail}))){
  let nombre=0, pause=false, fini=false, actif=false
  return {
    suivreTest(r){
      if(fini)return
      if(!actif&&r.phase==='active'){
        actif=true
        envoyer({type:'debut'})
      }
      if(!actif)return
      if(r.phase==='done'&&nombre===5){
        fini=true
        envoyer({type:'fin',levers:5,duree_ms:Math.round(r.elapsed),pause:r.hadPause})
      }else if(r.phase==='paused'&&!pause){
        pause=true
        envoyer({type:'pause',levers:nombre})
      }else if(r.phase==='active'){
        if(pause){
          pause=false
          envoyer({type:'reprise',levers:nombre})
        }
        if(r.count===nombre+1&&r.count<=5){
          nombre=r.count
          envoyer({type:'lever',levers:nombre})
        }
      }
    },
    annuler(){
      if(!fini)envoyer({type:'arret',levers:nombre})
      fini=true
    }
  }
}

export function lienFaceTime(contact){
  const cible=contact.trim()
  const tel=cible.replace(/[ ().-]/g,'')
  if(/^\+?\d{6,15}$/.test(tel))return 'facetime:'+tel
  if(/^[a-z0-9._+-]+@[a-z0-9.-]+\.[a-z]{2,}$/i.test(cible))return 'facetime:'+cible
  return null
}

export function instructionLive(signal){
  const {type,levers}=signal
  let content
  if(type==='lever'&&Number.isInteger(levers)&&levers>=1&&levers<=5){
    const mot=['Un','Deux','Trois','Quatre','Cinq'][levers-1]
    content='Solvena a détecté un lever. Dites maintenant une seule fois « '+mot+' ». Attendez ensuite le prochain signal, même après cinq.'
  }else if(type==='fin'&&levers===5){
    content="Le cinquième retour assis est confirmé. Dites « C'est terminé, merci. » Reprenez le bilan sans refaire l’exercice."
  }else if(type==='pause'||type==='reprise'||type==='debut'){
    content='Suivi Solvena ('+type+'). Attendez en silence le prochain signal de lever ou de fin.'
  }else if(type==='arret'){
    content="Exercice arrêté. Vérifiez que la personne va bien sans demander un nouvel essai."
  }else return null
  return {type:'session.instructions.append',content,delegation_id:null}
}

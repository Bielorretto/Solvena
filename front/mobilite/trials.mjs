// Les seuils de suivi vidéo sont expérimentaux. Voir les limites dans README.md.
export const trackingGraceMs=3500
const visible = p => p && p.visibility >= .4 &&
  p.x > .008 && p.x < .992 && p.y > .008 && p.y < .992
const mean = values => values.reduce((a,b) => a+b, 0) / values.length
const median = values => {
  const sorted=values.slice().sort((a,b)=>a-b)
  return (sorted[Math.floor((sorted.length-1)/2)]+sorted[Math.floor(sorted.length/2)])/2
}

// Une seule épaule ou hanche visible suffit pour la paire. Les abscisses et
// les ordonnées sont exprimées en fractions de la hauteur de l'image.
function pair(points,id,aspect) {
  const marks=[points[id],points[id+1]].filter(visible)
  if (!marks.length) return null
  return {
    x:mean(marks.map(p=>p.x))*aspect,
    y:mean(marks.map(p=>p.y)),
    width:marks.length===2 ? Math.abs(marks[0].x-marks[1].x)*aspect : 0,
  }
}

function body(hip,shoulder,elbow) {
  if (!hip && !shoulder) return null
  // Une pose inversée est parfois renvoyée lorsque le haut du corps sort.
  if (hip && shoulder && hip.y<=shoulder.y) return null
  // Privilégier la hauteur du buste. Si le siège est sous l'image, utiliser
  // aussi la hauteur épaule-coude pour limiter l'effet de la carrure.
  let scale=0
  if (shoulder) {
    if (hip) scale=hip.y-shoulder.y
    else {
      const byWidth=shoulder.width*1.18
      const byArm=elbow && elbow.y>shoulder.y ? (elbow.y-shoulder.y)*1.7 : 0
      scale=byArm && byWidth ? .65*byArm+.35*byWidth : byArm || byWidth
    }
  }
  return {hip,shoulder,elbow,scale,x:(hip || shoulder).x}
}

export function trunk(points,aspect) {
  return body(pair(points,23,aspect),pair(points,11,aspect),pair(points,13,aspect))
}

function reference(samples) {
  // La médiane évite de calibrer toute la série sur la première image.
  const typical=name=>{
    const marks=samples.map(k=>k[name]).filter(Boolean)
    if (!marks.length || marks.length<samples.length/2) return null
    const center=key=>median(marks.map(p=>p[key]))
    return {x:center('x'),y:center('y'),width:center('width')}
  }
  const estimate=body(typical('hip'),typical('shoulder'),typical('elbow'))
  return canCalibrate(estimate) ? estimate : samples.at(-1)
}

function canCalibrate(k) {
  if (!k?.shoulder || k.scale<=0) return false
  if (k.hip) return k.scale>k.shoulder.width*.28
  return k.shoulder.y+1.4*k.scale>=.98
}

function usable(k,base) {
  if (!k) return false
  if (!k.shoulder) return k.hip.y < base.shoulder.y+.8*base.scale
  return !k.hip || !base.hip || (k.scale/base.scale>.42 && k.scale/base.scale<1.9)
}

function choose(poses,aspect,base,lastX) {
  const choices=poses.map((p,index)=>({index,key:trunk(p,aspect)}))
    .filter(({key})=>{
      if (!key) return false
      if (!base) return poses.length===1 || Math.abs(key.x/aspect-.5)<.225
      const offset=Math.abs(key.x-base.x)/base.scale
      // De profil, le buste avance pendant la montée. Accepter une translation
      // progressive tout en gardant la chaise comme point d'ancrage.
      return offset<1.05 || (poses.length===1 && offset<2.2 &&
        lastX!==undefined && Math.abs(key.x-lastX)<base.scale*.75)
    })
  return choices.length===1 ? choices[0] : null
}

function chairPosition(b,k) {
  const rise=(from,to)=>from && to ? (from.y-to.y)/b.scale : null
  const lift=rise(b.hip,k.hip)
  const shoulders=rise(b.shoulder,k.shoulder)
  const elbows=rise(b.elbow,k.elbow)
  // Les déplacements sont mesurés en hauteurs de buste assis.
  let high
  if (lift!==null) {
    const nearTop=b.shoulder.y-lift*b.scale < .62*b.scale
    // Au bord supérieur, une montée plus courte est crédible si les trois
    // repères montent ensemble. Aucune montée déduite d'une disparition.
    const coordinated=lift>.40 && shoulders>.24 && elbows>.20
    high=(lift>.43 && shoulders>.33) ||
      (nearTop && coordinated) ||
      (nearTop && lift>.49 && (shoulders===null || shoulders>.2)) ||
      (lift>.65 && shoulders===null)
  } else {
    // Lorsque le bassin est coupé en position assise, recouper deux indices.
    const hipsInView=k.hip && k.hip.y<b.shoulder.y+.67*b.scale
    high=shoulders!==null ? shoulders>.52 && (elbows>.3 || hipsInView)
      : hipsInView && elbows>.4 && k.elbow.y<k.hip.y
  }
  const low=shoulders!==null && Math.abs(shoulders)<.25 &&
    (lift!==null ? Math.abs(lift)<.23 : elbows===null || Math.abs(elbows)<.28)
  return {high,low}
}

export class ChairTrial {
  state={phase:'position',count:0,elapsed:0,countdown:0,hint:'',index:-1,hadPause:false}
  base=null
  samples=[]
  standing=false
  since=null

  set(update) { return this.state={...this.state,...update} }
  finished() { return this.state.phase==='done' }
  finish(elapsed) {
    return this.set({phase:'done',title:'5 levers terminés',elapsed,
      hint:this.state.hadPause ? 'Temps actif estimé, hors pause. La série a été réalisée en plusieurs fois.'
        : 'Durée estimée du signal au dernier retour assis.'})
  }

  prepare(subject,t,received,ambiguous) {
    const k=subject?.key
    const b=this.base
    const brief=b && t-this.last<=550
    if (!canCalibrate(k)) {
      if (brief) return this.state
      this.samples=[]
      this.base=null
      return this.set({phase:'position',index:-1,countdown:0,hint:ambiguous ?
        'Restez au centre, votre proche sur le côté.' : 'Centrez le buste en position assise.'})
    }
    if (!brief) {
      this.begin=t
      this.samples=[]
    } else if (Math.abs(k.shoulder.y-b.shoulder.y)>b.scale*.29 ||
               (k.hip && b.hip && Math.abs(k.hip.y-b.hip.y)>b.scale*.24)) {
      return this.state
    }
    this.last=t
    this.samples.push(k)
    if (this.samples.length>40) this.samples.shift()
    this.base=reference(this.samples)
    const countdown=Math.max(0,Math.ceil((this.begin+3000-t)/1000))
    if (countdown) return this.set({phase:'countdown',countdown,index:subject.index,
      hint:'Restez assis jusqu’au signal.'})
    this.start=received
    this.lastX=this.base.x
    this.samples=[]
    return this.set({phase:'active',countdown:0,index:subject.index,hint:'Top ! Levez-vous.'})
  }

  pause(at) {
    this.samples=[]
    this.since=null
    this.set({phase:'paused',index:-1,hadPause:true,elapsed:Math.max(this.state.elapsed,at-this.start),
      hint:'Revenez vous asseoir dans le cadre pour reprendre.'})
  }

  resume(subject,t,received) {
    const k=subject?.key
    const b=this.base
    // Reprendre à partir d'une assise observée, jamais sur une montée ou
    // sur la seule réapparition d'une personne debout dans le champ.
    if (!canCalibrate(k) || k.shoulder.y<b.shoulder.y-.3*b.scale ||
        (k.hip && b.hip && k.hip.y<b.hip.y-.3*b.scale)) {
      this.samples=[]
      this.since=null
      return this.set({index:-1,hint:'Revenez vous asseoir dans le cadre pour reprendre.'})
    }
    const previous=this.samples.at(-1)
    if (previous && (t-this.last>400 || Math.abs(k.shoulder.y-previous.shoulder.y)>.16*k.scale)) {
      this.samples=[]
      this.since=null
    }
    this.since??=t
    this.last=t
    this.samples.push(k)
    if (t-this.since<350) return this.set({index:subject.index,hint:'Restez assis un instant…'})
    this.base=reference(this.samples)
    this.samples=[]
    this.lastX=this.base.x
    this.since=null
    this.standing=false
    if (this.state.count===5) return this.finish(this.state.elapsed)
    this.start=received-this.state.elapsed
    return this.set({phase:'active',index:subject.index,hint:'Reprise · Levez-vous.'})
  }

  update(poses,t,aspect,received=t) {
    if (this.finished()) return this.state
    const changed=this.aspect!==undefined && Math.abs(aspect-this.aspect)>.01
    this.aspect=aspect
    const gap=t-this.last
    if (this.state.phase==='active' && (changed || gap>trackingGraceMs)) {
      this.pause(Math.min(t,this.last+trackingGraceMs))
    }
    const paused=this.state.phase==='paused'
    const subject=choose(poses,aspect,paused ? null : this.base,this.lastX)
    if (paused) return this.resume(subject,t,received)
    if (this.state.phase!=='active') return this.prepare(subject,t,received,poses.length>1)

    const elapsed=Math.max(0,t-this.start)
    if (!usable(subject?.key,this.base)) {
      // Ne pas extrapoler une répétition ni un retour assis pendant une absence.
      if (this.standing || poses.length>1) this.since=null
      return this.set({index:-1,elapsed})
    }
    this.last=t
    this.lastX=subject.key.x
    const {high,low}=chairPosition(this.base,subject.key)
    let count=this.state.count
    if (this.standing ? low : high) {
      this.since??=t
      if (t-this.since>=100) {
        const timeOfChange=this.since
        this.since=null
        this.standing=!this.standing
        if (this.standing) count++
        else if (count===5) return this.finish(timeOfChange-this.start)
      }
    } else this.since=null
    const hint=this.standing ? (count===5?'Rasseyez-vous pour terminer.':'Rasseyez-vous.') : 'Levez-vous complètement.'
    return this.set({count,index:subject.index,elapsed,hint})
  }
}

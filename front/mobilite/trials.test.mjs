import { test } from 'node:test'
import assert from 'node:assert/strict'
import { ChairTrial } from './trials.mjs'

// Only shoulders and hips are present, including in the positive examples.
function torso(lift=0, lean=0) {
  const p=[]
  for(const side of [0,1]){
    const x=.47+.06*side
    p[11+side]={x:x+lean,y:.45-lift,visibility:.99}
    p[23+side]={x,y:.76-lift,visibility:.99}
  }
  return [p]
}
function seated(){
  const trial=new ChairTrial()
  for(let t=0;t<3000;t+=100)assert.equal(trial.update(torso(),t,16/9).countdown,3-Math.floor(t/1000))
  assert.equal(trial.update(torso(),3000,16/9).phase,'active')
  return trial
}
test('5 levers, arrêt au dernier retour assis, chrono hors décompte',()=>{
  const trial=seated()
  for(let i=0;i<5;i++){
    const t=3000+i*2000
    for(let n=100;n<2000;n+=100){
      const state=trial.update(torso(n>=400&&n<1300?.265:0),t+n,16/9)
      if(n===1100){assert.equal(state.count,i+1);assert.equal(state.phase,'active')}
    }
  }
  assert.equal(trial.state.phase,'done')
  assert.equal(trial.state.elapsed,9300)
})
test('bruit, demi-lever, bras et inclinaison du buste ne déclenchent pas de lever',()=>{
  const trial=seated()
  for(let i=1;i<=40;i++){
    const p=torso(i===15?.32:i%2?.09:0,i<10?.075:0)
    p[0][15]={x:.3,y:Math.sin(i),visibility:1}
    trial.update(p,3000+i*100,16/9)
  }
  assert.equal(trial.state.count,0)
})
test('3 secondes hors champ restent dans le chrono, sans compter de faux lever',()=>{
  const trial=seated()
  trial.update([...torso(),...torso(.26)],3300,16/9)
  for(let t=3400;t<=6100;t+=100){
    const r=trial.update([],t,16/9)
    assert.equal(r.phase,'active')
    assert.equal(r.elapsed,t-3000)
    assert.equal(r.count,0)
  }
  assert.equal(trial.update(torso(),6200,16/9).hadPause,false)
})

test('hanches seules debout, retour assis obligatoire après le cinquième lever',()=>{
  const c=seated()
  const cropped=torso(.27)
  for(const id of [11,12])cropped[0][id].y=-.05
  for(let n=0;n<5;n++){
    const t=3100+n*2800
    for(let i=0;i<24;i++)c.update(cropped,t+i*100,16/9)
    assert.equal(c.state.count,n+1)
    assert.equal(c.state.phase,'active')
    c.update(torso(),t+2400,16/9)
    c.update(torso(),t+2550,16/9)
  }
  assert.equal(c.state.phase,'done')
  assert.equal(c.state.elapsed,13700)
})

test('un point haut de part et d’autre d’une brève coupure confirme un seul lever',()=>{
  const c=seated()
  c.update(torso(.255),3100,16/9)
  for(let t=3200;t<=4600;t+=100){
    const r=c.update([],t,16/9)
    assert.equal(r.count,0)
    assert.equal(r.elapsed,t-3000)
    assert.equal(r.phase,'active')
  }
  assert.equal(c.update(torso(.245),4700,16/9).count,1)
  assert.equal(c.update([],5950,16/9).hint,'Rasseyez-vous.')
  assert.equal(c.update(torso(.26),6000,16/9).count,1)
  c.update(torso(),6050,16/9)
  c.update(torso(),6180,16/9)
  assert.equal(c.standing,false)
})

test('aucun lever déduit du seul trou de détection ou d’une pose inversée',()=>{
  const c=seated()
  c.update(torso(.26),3100,16/9)
  const inverted=torso(.27)
  for(const id of [11,12])inverted[0][id].y=.85
  for(let t=3200;t<4500;t+=100)c.update(t%200 ? inverted : [],t,16/9)
  assert.equal(c.update(torso(),4500,16/9).count,0)
  c.update(torso(.24),4600,16/9)
  assert.equal(c.update([],6900,16/9).count,0)
  assert.equal(c.update([],8200,16/9).phase,'paused')
})

function closeUp(raise=0,arm=raise) {
  const p=[]
  for(const side of [0,1]){
    const x=.35+.3*side
    p[11+side]={x,y:.59-raise,visibility:1}
    p[13+side]={x,y:.90-arm,visibility:.8}
    p[23+side]={x,y:1.16-raise,visibility:.05}
  }
  return [p]
}
test('plan serré, épaules et coudes prennent le relais, les bras seuls ne comptent pas',()=>{
  const c=new ChairTrial()
  for(let t=0;t<=3000;t+=100)c.update(t>=700&&t<1100?[]:closeUp(),t,4/3)
  assert.equal(c.state.phase,'active')
  for(let t=3100;t<=3700;t+=100)c.update(closeUp(0,.37),t,4/3)
  assert.equal(c.state.count,0)
  for(let t=3800;t<=4200;t+=100)c.update(closeUp(.42),t,4/3)
  assert.equal(c.state.count,1)
  c.update(closeUp(),4400,4/3)
  c.update(closeUp(),4550,4/3)
  assert.equal(c.standing,false)
})

test('suivi possible avec une épaule et la hanche opposée, sans pieds ni mains',()=>{
  const c=new ChairTrial()
  for(let t=0;t<=3600;t+=100){
    const p=torso(t>3100?.24:0)
    delete p[0][11]
    delete p[0][24]
    c.update(p,t,16/9)
  }
  assert.equal(c.state.count,1)
})

test('absence prolongée, retour debout puis assis, reprise sans refaire le décompte',()=>{
  const c=seated()
  c.update(torso(.27),3100,16/9)
  c.update(torso(.27),3250,16/9)
  assert.equal(c.update([],6400,16/9).phase,'active')
  const pause=c.update([],6900,16/9)
  assert.equal(pause.phase,'paused')
  assert.equal(pause.count,1)
  assert.equal(pause.elapsed,3750)
  assert.equal(c.update([],160000,16/9).elapsed,pause.elapsed)
  for(let t=160100;t<=160900;t+=100)assert.equal(c.update(torso(.27),t,16/9).phase,'paused')
  for(let t=161000;t<=161400;t+=100)c.update(torso(),t,16/9)
  assert.equal(c.state.phase,'active')
  assert.equal(c.state.count,1)
  assert.equal(c.state.elapsed,pause.elapsed)
  c.update(torso(.25),161700,16/9)
  assert.equal(c.update(torso(.25),161850,16/9).count,2)
  assert.equal(c.state.elapsed,pause.elapsed+450)
  assert.equal(c.state.hadPause,true)
})

test('après le cinquième lever, une longue coupure attend un retour assis confirmé',()=>{
  const c=seated()
  for(let n=0;n<5;n++){
    const t=3200+1600*n
    c.update(torso(.24),t,16/9)
    c.update(torso(.24),t+100,16/9)
    if(n===4)break
    c.update(torso(),t+900,16/9)
    c.update(torso(),t+1100,16/9)
  }
  assert.equal(c.state.count,5)
  assert.equal(c.update([],14400,16/9).phase,'paused')
  for(let t=15000;t<=15400;t+=100)c.update(torso(),t,16/9)
  assert.equal(c.state.phase,'done')
  assert.equal(c.state.count,5)
  assert.match(c.state.hint,/hors pause/)
})

test('changement de format en cours de test, recalage automatique',()=>{
  const c=seated()
  assert.equal(c.update(torso(),3100,4/3).phase,'paused')
  for(let t=3200;t<=3600;t+=100)c.update(torso(),t,4/3)
  assert.equal(c.state.phase,'active')
  assert.equal(c.state.elapsed,200)
})

test('cinq levers sur plusieurs hauteurs de buste, carrures et amplitudes',()=>{
  for(const aspect of [4/3,16/9])for(const size of [.08,.17,.35,.55]){
    for(const width of [.45,.85,1.35])for(const amplitude of [.48,.87]){
      const c=new ChairTrial()
      function posture(t,up){
        const p=[]
        const y=.86-(up?size*amplitude:0)+.015*size*Math.sin(t)
        for(const side of [0,1]){
          const dx=(side-.5)*size*width/aspect
          p[11+side]={x:.5+dx,y:y-size,visibility:.8}
          p[23+side]={x:.5+dx*.7,y,visibility:.93}
        }
        return [p]
      }
      for(let t=0;t<=3000;t+=100)c.update(posture(t,false),t,aspect)
      for(let n=0;n<5;n++){
        const start=3100+n*1400
        for(let dt=0;dt<1400;dt+=100)c.update(posture(start+dt,dt<700),start+dt,aspect)
      }
      assert.equal(c.state.phase,'done',JSON.stringify({aspect,size,width,amplitude}))
      assert.equal(c.state.count,5)
    }
  }
})

test('une première image imprécise ne fixe pas la hauteur du buste',()=>{
  const c=new ChairTrial()
  c.update(torso(-.045),0,16/9)
  for(let t=100;t<=3000;t+=100)c.update(torso(),t,16/9)
  assert.equal(c.state.phase,'active')
  assert.equal(c.base.hip.y,.76)
  assert.equal(c.base.shoulder.y,.45)
})

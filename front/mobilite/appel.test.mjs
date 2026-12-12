import {test} from 'node:test'
import assert from 'node:assert/strict'
import {instructionLive, lienFaceTime, suiviAppel} from './appel.js'

test('les annonces suivent les cinq levers, la fin attend le retour assis',()=>{
  const events=[]
  const session=suiviAppel(e=>events.push(e))
  for(let count=0;count<=5;count++){
    for(let i=0;i<8;i++)session.suivreTest({phase:'active',count})
    if(count===2){
      session.suivreTest({phase:'paused',count})
      session.suivreTest({phase:'active',count})
    }
  }
  assert.deepEqual(events.map(e=>e.type),['debut','lever','lever','pause','reprise','lever','lever','lever'])
  const lever=events.filter(e=>e.type==='lever')
  assert.deepEqual(lever.map(e=>e.levers),[1,2,3,4,5])
  for(const [i,mot] of ['Un','Deux','Trois','Quatre','Cinq'].entries()){
    assert.ok(instructionLive(lever[i]).content.includes('« '+mot+' »'))
  }
  for(let i=0;i<3;i++)session.suivreTest({phase:'done',count:5,elapsed:9300,hadPause:true})
  assert.equal(events.length,9)
  assert.deepEqual(events.at(-1),{type:'fin',levers:5,duree_ms:9300,pause:true})
  assert.match(instructionLive(events.at(-1)).content,/terminé/)
})

test('annulation sans fin ni comptage supplémentaire',()=>{
  const events=[]
  const session=suiviAppel(e=>events.push(e))
  session.annuler()
  session.suivreTest({phase:'active',count:1})
  assert.deepEqual(events,[{type:'arret',levers:0}])
  assert.equal(instructionLive({type:'lever',levers:6}),null)
})

test('lien Apple uniquement pour un contact valide, sans lancer un appel',()=>{
  assert.equal(lienFaceTime(' +1 202 555 0123 '),'facetime:+12025550123')
  assert.equal(lienFaceTime('demo@example.com'),'facetime:demo@example.com')
  for(const c of ['','javascript:alert(0)','*123#','foo?x=3'])assert.equal(lienFaceTime(c),null)
})

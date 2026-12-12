import React, { useState } from 'react'
import { createRoot } from 'react-dom/client'
import { Armchair, Camera, CameraOff, Lock, RotateCcw, ShieldCheck, Square, Volume2, VolumeX, Video } from 'lucide-react'
import { Waves } from '../src/background/Waves'
import '../src/index.css'
import './mobility.css'
import { makePage } from './mobility.js'
import { lienFaceTime } from './appel.js'

function FaceTime(){
  const [contact,modifier]=useState('')
  const lien=lienFaceTime(contact)
  return <section className="mv-call">
    <label htmlFor="contact">Essai FaceTime</label>
    <input id="contact" autoComplete="off" type="text" value={contact} placeholder="Numéro ou adresse e-mail"
      onChange={e=>modifier(e.target.value)}/>
    <a href={lien||undefined} aria-disabled={!lien}><Video size={20}/> Ouvrir FaceTime</a>
    <small>Sur appareil Apple. La caméra de FaceTime reste séparée du compteur.</small>
  </section>
}

function Guide(){
  return <>
    <div className="mv-sights">{[1,2,3,4].map(i=><i key={i}/>)}</div>
    <svg viewBox="0 0 360 360" className="mv-guide" aria-hidden="true">
      <defs>
        <linearGradient id="body" x2="0" y2="1">
          <stop stopColor="#80cffe" stopOpacity=".4"/>
          <stop offset="1" stopColor="#9cc5ff" stopOpacity=".09"/>
        </linearGradient>
      </defs>
      <g fill="#203f70" stroke="#81afe0" strokeWidth="3">
        <rect x="98" y="106" width="164" height="152" rx="20"/>
        <path d="M108 253l-7 89m151-89 7 89M95 249h170" strokeWidth="9" strokeLinecap="round"/>
      </g>
      <g stroke="#c2e8ff" strokeWidth="2.5" fill="url(#body)">
        <circle cx="180" cy="58" r="37"/>
        <path d="M125 222l-9-85q-2-29 31-31h66q33 2 31 31l-9 85q-56 12-110 0Z"/>
        <path d="M130 221q-36 4-25 34l9 80h35l8-70 23-10 23 10 8 70h35l9-80q11-30-25-34Z"/>
      </g>
      <path d="M126 127l-20 66 30 39m98-105 20 66-30 39" stroke="#96c7f5" strokeWidth="23" strokeLinecap="round" strokeLinejoin="round" fill="none"/>
      <path d="M130 127h100l-9 90h-82Z" fill="none" stroke="#89f3ff" strokeWidth="3"/>
      {[130,230,139,221].map((x,i)=><circle key={x} cx={x} cy={i<2?127:217} r="7" fill={i<2?'white':'#95ffcd'}/>)}
    </svg>
  </>
}

function audio(){
  const ctx=window.AudioContext&&new AudioContext()
  const synth=window.speechSynthesis
  synth?.getVoices()
  let speaking=false
  function stop(){
    if(speaking)synth.cancel()
    speaking=false
  }
  return {
    say(text){
      const voice=synth?.getVoices().find(v=>v.localService&&v.lang.startsWith('fr'))
      if(!voice)return
      stop()
      const message=new SpeechSynthesisUtterance(text)
      message.lang=voice.lang
      message.voice=voice
      speaking=true
      synth.speak(message)
    },
    tone(long){
      stop()
      if(!ctx||ctx.state==='closed')return
      if(ctx.state==='suspended')ctx.resume()
      const note=ctx.createOscillator(),gain=ctx.createGain()
      note.frequency.value=long?880:520
      note.connect(gain).connect(ctx.destination)
      gain.gain.value=.085
      gain.gain.exponentialRampToValueAtTime(.0001,ctx.currentTime+(long?.48:.2))
      note.start()
      note.stop(ctx.currentTime+.5)
    },
    close(){stop();ctx?.close()}
  }
}

const Mobility=makePage(React,{Guide,FaceTime,audio,Chair:Armchair,Shield:ShieldCheck,Lock,
  Sound:Volume2,Mute:VolumeX,Off:CameraOff,Video:Camera,Stop:Square,Retry:RotateCcw})
createRoot(document.getElementById('root')).render(<div className="app"><div className="stage"><Waves/><Mobility/></div></div>)

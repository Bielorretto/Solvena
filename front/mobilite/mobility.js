import { ChairTrial, trackingGraceMs } from './trials.mjs'
import { cameraOptions, minimizeZoom, trackVideo } from './camera.js'
import { suiviAppel } from './appel.js'

const voixExterne=location.hash==='#appel'

document.title='Solvena · 5 levers de chaise'
const chairSteps=[
  'Asseyez-vous sur une chaise stable. Centrez le buste. Vos épaules peuvent sortir du cadre en vous levant.',
  'Restez assis pendant le décompte de 3 secondes.',
  'Au signal, levez-vous complètement et rasseyez-vous cinq fois, aussi vite que possible sans vous mettre en danger.',
]
const format=ms=>(ms/1000).toFixed(1).replace('.',',')+' s'
const errors={
  NotAllowedError:'Autorisez la caméra dans le navigateur, puis réessayez.',
  NotFoundError:'Aucune caméra détectée. Vérifiez le branchement.',
  NotReadableError:'Caméra occupée. Fermez les autres applications qui l’utilisent.',
}

function draw(canvas,frame,index) {
  const {width,height}=frame
  if(canvas.width!==width||canvas.height!==height){canvas.width=width;canvas.height=height}
  const ctx=canvas.getContext('2d')
  if(!ctx)return
  ctx.clearRect(0,0,width,height)
  const p=frame.poses[index]
  if(!p)return
  const links=[[11,12],[11,23],[12,24],[23,24]]
  const inFrame=id=>p[id]?.visibility>=.4 && p[id].y>0 && p[id].y<1 && p[id].x>0 && p[id].x<1
  if(!inFrame(23)&&!inFrame(24))links.push([11,13],[12,14])
  ctx.lineWidth=Math.max(2,width/350)
  ctx.lineCap='round'
  ctx.strokeStyle='#89f3ff'
  ctx.shadowColor='#10395b'
  ctx.shadowBlur=4
  for (const [a,b] of links) {
    if(!inFrame(a)||!inFrame(b))continue
    ctx.beginPath()
    ctx.moveTo(p[a].x*width,p[a].y*height)
    ctx.lineTo(p[b].x*width,p[b].y*height)
    ctx.stroke()
  }
  for(const id of new Set(links.flat())) {
    if(!inFrame(id))continue
    ctx.fillStyle=id>=23?'#95ffcd':'#fff'
    ctx.beginPath()
    ctx.arc(p[id].x*width,p[id].y*height,width/160,0,Math.PI*2)
    ctx.fill()
  }
}

export function makePage(React,ui) {
  const {createElement:h,useState,useRef,useEffect}=React
  const icon=(Icon,size=22)=>h(Icon,{size,'aria-hidden':true})
  const button=(cls,onClick,...children)=>h('button',{type:'button',className:cls,onClick},...children)
  return function Mobility() {
    const [status,setStatus]=useState('idle')
    const [error,setError]=useState('')
    const [reading,show]=useState({})
    const [sound,setSound]=useState(true)
    const [frameFormat,setFrameFormat]=useState('4:3')
    const [zoomMin,setZoomMin]=useState(false)
    const video=useRef(null),overlay=useRef(null),session=useRef(null),audio=useRef(null)
    const live=status==='live', loading=status==='loading', waiting=status==='request'
    const busy=live||loading||waiting, result=status==='result'
    const active=reading.phase==='active', countdown=reading.phase==='countdown'
    const paused=reading.phase==='paused'
    const liaison=useRef(null)

    function silence(){audio.current?.close();audio.current=null}
    function toggle(){
      if(sound)silence()
      else if(busy){audio.current=ui.audio();audio.current.tone(false)}
      setSound(!sound)
    }
    function reset(){
      session.current?.close()
      silence()
      show({});setError('');setStatus('idle')
    }
    function stop(){
      reset()
      liaison.current?.annuler()
    }
    useEffect(()=>{
      const hide=()=>{if(document.hidden&&session.current)stop()}
      document.addEventListener('visibilitychange',hide)
      window.addEventListener('pagehide',stop)
      return ()=>{
        document.removeEventListener('visibilitychange',hide)
        window.removeEventListener('pagehide',stop)
        session.current?.close()
        silence()
      }
    },[])

    async function start() {
      const appel=suiviAppel()
      liaison.current=appel
      reset()
      if (!navigator.mediaDevices?.getUserMedia){
        setError('Ouvrez Solvena sur localhost dans un navigateur autorisant la caméra.')
        return
      }
      const player=video.current, canvas=overlay.current
      const tracker=new ChairTrial()
      let stream,release,wait,watch,closed=false,lastFrame=0
      const close=()=>{
        if(closed)return
        closed=true
        clearTimeout(wait)
        clearInterval(watch)
        release?.()
        stream?.getTracks().forEach(track=>track.stop())
        player.srcObject=null
        canvas.getContext('2d')?.clearRect(0,0,canvas.width,canvas.height)
        session.current=null
      }
      const fail=reason=>{
        if(closed)return
        close();silence();setStatus('idle');show({});setError(reason)
        appel.annuler()
      }
      const finish=r=>{
        close()
        show(r);setStatus('result')
        audio.current?.tone(true)
        if(!voixExterne)audio.current?.say(r.title)
      }
      function update(frame) {
        if(closed)return
        const now=performance.now()
        if(!lastFrame)setStatus('live')
        lastFrame=now
        const before=tracker.state
        const aspect=frame.width/frame.height
        const r=tracker.update(frame.poses,frame.time,aspect,now)
        appel.suivreTest(r)
        draw(canvas,frame,r.index)
        if(tracker.finished()){finish(r);return}
        if(r.countdown&&r.countdown!==before.countdown)audio.current?.tone(false)
        if(before.phase!=='active'&&r.phase==='active')audio.current?.tone(true)
        if(!voixExterne&&r.count!==before.count)audio.current?.say(String(r.count))
        if(r.hint!==before.hint||r.phase!==before.phase||r.countdown!==before.countdown||
           r.count!==before.count||Math.floor(r.elapsed/100)!==Math.floor(before.elapsed/100))show(r)
      }
      session.current={close}
      setStatus('request')
      if(sound){try{audio.current=ui.audio()}catch{silence()}}
      const preview=player.closest('.mv-preview')
      if(preview?.getBoundingClientRect().top<0)preview.scrollIntoView({block:'start'})
      try{
        wait=setTimeout(()=>fail('La caméra attend une autorisation. Réessayez quand vous êtes prêt.'),30000)
        const devices=navigator.mediaDevices
        stream=await devices.getUserMedia(cameraOptions(frameFormat,devices.getSupportedConstraints?.()))
        if(closed){stream.getTracks().forEach(t=>t.stop());return}
        clearTimeout(wait)
        const track=stream.getVideoTracks()[0]
        track.onended=()=>fail('La caméra a été déconnectée.')
        setStatus('loading')
        wait=setTimeout(()=>fail('Aucune image reçue. Fermez Caméra Windows puis réessayez.'),8000)
        const atMinimum=await minimizeZoom(track)
        if(closed)return
        setZoomMin(atMinimum)
        player.srcObject=stream
        await player.play()
        clearTimeout(wait)
        if(closed)return
        release=trackVideo(player,update,fail)
        watch=setInterval(()=>{
          const now=performance.now()
          if(lastFrame && now-lastFrame>trackingGraceMs &&
              ['active','countdown'].includes(tracker.state.phase)){
            const r=tracker.update([],now,tracker.aspect)
            appel.suivreTest(r)
            canvas.getContext('2d')?.clearRect(0,0,canvas.width,canvas.height)
            show({...r,hint:'En attente du retour de l’image…'})
          }
        },350)
      }catch(e){fail(errors[e.name]||'Impossible de démarrer la caméra. Réessayez.')}
    }

    const prompt=waiting?'Autorisez la caméra dans le navigateur.':loading?'Démarrage du suivi…':reading.hint
    const current=active||paused?2:countdown?1:0
    return h('div',{className:'page mv-page'},h('div',{className:'mv-wrap'},
      h('header',{className:'mv-header'},h('h1',null,'5 levers de chaise'),
        h('span',{className:'mv-brand'},h('img',{src:'/favicon.svg',alt:'',width:43,height:43}),'Solvena')),
      location.hash==='#facetime'&&!busy&&h(ui.FaceTime),
      h('div',{className:'mv-grid'},
        h('section',{className:'glass mv-preview','aria-label':'Aperçu de la caméra'},
          h('div',{className:live?'mv-screen on':'mv-screen'},
            !live&&!loading&&!result&&h(ui.Guide,{test:'chair'}),
            h('div',{className:'mv-capture',hidden:!live&&!loading},
              h('video',{ref:video,muted:true,autoPlay:true,playsInline:true,'aria-label':'Image en direct'}),
              h('canvas',{ref:overlay,'aria-hidden':true})),
            h('div',{className:'mv-top'},
              h('span',{className:'mv-state'},live?h('i'):icon(ui.Off,18),
                live?(zoomMin?'En direct · Zoom min.':'En direct'):waiting?'Autorisation':loading?'Démarrage':'Caméra éteinte'),
              !busy&&h('select',{className:'mv-format',value:frameFormat,'aria-label':'Format préféré de la caméra',
                onChange:e=>setFrameFormat(e.target.value)},
                h('option',{value:'4:3'},'Format 4:3'),h('option',{value:'16:9'},'Format 16:9')),
              h('button',{type:'button',className:'mv-sound',onClick:toggle,'aria-pressed':sound,
                'aria-label':sound?'Couper le son':'Activer le son'},icon(sound?ui.Sound:ui.Mute))),
            loading&&h('div',{className:'mv-spinner','aria-hidden':true}),
            live&&countdown&&h('strong',{className:'mv-count'},reading.countdown),
            live&&(active||paused)&&h('div',{className:'mv-stopwatch'+(paused?' paused':'')},
              paused&&h('span',null,'Pause'),h('strong',null,reading.count+' / 5'),format(reading.elapsed)),
            busy&&h('div',{role:'status',className:'mv-prompt'},prompt),
            result&&h('div',{className:'mv-result',role:'status'},
              icon(ui.Shield,48),h('strong',null,reading.title),
              h('b',null,format(reading.elapsed)),h('span',null,reading.hint))),
          h('div',{className:'mv-local'},icon(ui.Lock,18),'La vidéo reste sur cet appareil.')),
        h('section',{className:'glass mv-info'+(busy?' busy':'')},
          h('div',{className:'mv-label'},icon(ui.Chair),'Test chronométré inspiré d’ICOPE'),
          h('h2',null,'Consignes'),
          error?h('div',{className:'mv-error',role:'alert'},error):
            h('ol',{className:'mv-steps'},...chairSteps.map((text,i)=>
              h('li',{key:i,className:busy&&current===i?'current':''},h('span',null,i+1),text))),
          h('div',{className:'mv-safety'},icon(ui.Shield,23),'Un proche reste à côté de vous. En cas de doute, restez assis.'),
          (busy?button('mv-start stop',stop,icon(ui.Stop),'Arrêter'):
            button('mv-start',start,icon(result||error?ui.Retry:ui.Video),
              result||error?'Réessayer':'Activer la caméra')))),
      h('footer',{className:'mv-foot'},
        'Le compteur estime les levers à partir du mouvement du buste. Les appuis et l’extension complète des jambes restent à vérifier.')))
  }
}

import net from './network.json'
import type { DomainId, Level } from '../types'
import { DOMAIN_NAMES, LEVEL_LABEL } from '../domains'
import { regionOf, type RegionId } from './regions'

// Brain drawn as a neural network: nodes sampled on a real 3D brain mesh (CC0, OpenGameArt),
// links between near neighbours, light signals hopping along links, alert zones in status colours.

export interface BrainState { levels: Partial<Record<DomainId, Level>>; selected: DomainId | null }

const N = net.n as [number, number, number][]
const E = net.e as [number, number][]
const ZC = net.zones as Record<DomainId, number>
const RGB: Record<1 | 2, [number, number, number]> = { 1: [255, 176, 64], 2: [255, 84, 104] }
const ELEV = (22 * Math.PI) / 180 // camera slightly above the brain
const BUCKETS = 6
const ZONE_R = 0.2

const REG = N.map(regionOf)

const adj: number[][] = N.map(() => [])
E.forEach(([a, b]) => { adj[a].push(b); adj[b].push(a) })

// zone membership: neurons near each zone centre, weighted by closeness
const zoneOf: (DomainId | null)[] = new Array(N.length).fill(null)
const zoneW = new Float32Array(N.length)
for (const k of Object.keys(ZC) as DomainId[]) {
  const c = N[ZC[k]]
  N.forEach((p, i) => {
    const d = Math.hypot(p[0] - c[0], p[1] - c[1], p[2] - c[2])
    if (d < ZONE_R && 1 - d / ZONE_R > zoneW[i]) { zoneOf[i] = k; zoneW[i] = 1 - d / ZONE_R }
  })
}

function sprite(r: number, g: number, b: number) {
  const s = document.createElement('canvas'); s.width = s.height = 64
  const x = s.getContext('2d')!, gr = x.createRadialGradient(32, 32, 0, 32, 32, 32)
  gr.addColorStop(0, `rgba(${r},${g},${b},1)`); gr.addColorStop(0.25, `rgba(${r},${g},${b},.45)`); gr.addColorStop(1, `rgba(${r},${g},${b},0)`)
  x.fillStyle = gr; x.fillRect(0, 0, 64, 64); return s
}

const ease = (x: number) => 1 - Math.pow(1 - Math.max(0, Math.min(1, x)), 3)

/** Starts the animation on `canvas`; reads `getState()` every frame. Returns a stop function. */
export function startBrain(canvas: HTMLCanvasElement, getState: () => BrainState, onPick?: (r: RegionId | null, x: number, y: number) => void): () => void {
  const cx = canvas.getContext('2d')!
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches
  let seed = 7
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  const hubs: number[] = []
  while (hubs.length < 12) { const i = Math.floor(rnd() * N.length); if (!hubs.includes(i)) hubs.push(i) }
  const white = N.map(() => rnd() < 0.18)
  const flash = new Float32Array(N.length)
  const GLOW = sprite(140, 215, 255), SPARK = sprite(235, 250, 255), GREEN = sprite(90, 235, 150)
  const ZG = { 1: sprite(...RGB[1]), 2: sprite(...RGB[2]) }

  let W = 0, H = 0, dpr = 1, scale = 1, ox = 0, oy = 0
  const resize = () => {
    dpr = Math.min(window.devicePixelRatio || 1, 2)
    W = canvas.clientWidth; H = canvas.clientHeight
    canvas.width = W * dpr; canvas.height = H * dpr
    scale = Math.min(W / 2.5, H / 1.9); ox = W / 2; oy = H / 2
  }
  const ro = new ResizeObserver(resize); ro.observe(canvas); resize()

  // rotation: slow spin, drag by hand, ease toward a selected zone
  let picked: RegionId | null = null, pickedAt = 0
  const SPIN = reduce ? 0 : 0.08
  let ang = -0.45, idleUntil = 0, target: number | null = null
  let drag: { x: number; y: number; a: number } | null = null
  const down = (e: PointerEvent) => { drag = { x: e.clientX, y: e.clientY, a: ang }; target = null; canvas.setPointerCapture(e.pointerId) }
  const move = (e: PointerEvent) => { if (drag) ang = drag.a + (e.clientX - drag.x) * 0.008 }
  const up = (e: PointerEvent) => {
    if (!drag) return
    idleUntil = performance.now() / 1000 + 3
    // a click (not a drag): nearest zone facing the viewer, within 60px; the brain holds still while its text is open
    if (e.type === 'pointerup' && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 5) {
      const r = canvas.getBoundingClientRect(), mx = e.clientX - r.left, my = e.clientY - r.top
      // nearest neuron on the visible side, within 28px: its region is the one clicked
      let best = -1, bd = 28
      for (let i = 0; i < N.length; i++) {
        const d = Math.hypot(P[i * 3] - mx, P[i * 3 + 1] - my) - 12 * P[i * 3 + 2] // front wins over back
        if (P[i * 3 + 2] > 0.35 && d < bd) { bd = d; best = i }
      }
      picked = best < 0 ? null : REG[best]; pickedAt = performance.now() / 1000
      if (picked) { ang = drag.a; idleUntil = Infinity } // holds still while the text is open
      onPick?.(picked, mx, my)
    }
    drag = null
  }
  canvas.addEventListener('pointerdown', down); canvas.addEventListener('pointermove', move)
  canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up)

  // intro once per session: neurons gather from a wide cloud
  let introDone = reduce
  try { introDone ||= sessionStorage.getItem('brainIntro') === '1'; sessionStorage.setItem('brainIntro', '1') } catch { /* private mode */ }
  const T0 = performance.now() / 1000, INTRO = introDone ? 0 : 2.4
  const from = N.map(() => {
    const a = rnd() * 6.283, b = Math.acos(2 * rnd() - 1), r = 2.2 + rnd() * 1.6
    return [r * Math.sin(b) * Math.cos(a), r * Math.sin(b) * Math.sin(a), r * Math.cos(b)]
  })
  const delay = N.map(() => rnd() * 0.6)

  type Pulse = { a: number; b: number; p: number; hops: number; v: number }
  const pulses: Pulse[] = []
  const newPulse = (t: number, start?: number) => {
    const a = start ?? Math.floor(rnd() * N.length); if (!adj[a].length) return
    pulses.push({ a, b: adj[a][Math.floor(rnd() * adj[a].length)], p: 0, hops: 3 + Math.floor(rnd() * 6), v: 0.7 + rnd() * 0.5 })
    flash[a] = t
  }

  let sel: DomainId | null = null, selAt = -99
  const P = new Float32Array(N.length * 3) // projected x, y, depth (0 back … 1 front)
  let last = performance.now(), raf = 0

  const frame = (now: number) => {
    const { levels, selected } = getState()
    const t = now / 1000, dt = Math.min(0.05, (now - last) / 1000); last = now
    if (selected !== sel) { sel = selected; selAt = t; if (picked) { picked = null; onPick?.(null, 0, 0) } if (sel) { const c = N[ZC[sel]]; let a = Math.atan2(-c[1], c[0]) - 0.35; while (a - ang > Math.PI) a -= 6.2832; while (ang - a > Math.PI) a += 6.2832; target = a } }
    const lvl = (i: number): Level => (zoneOf[i] ? levels[zoneOf[i]!] ?? 0 : 0)
    const it = t - T0, intro = INTRO ? ease(it / INTRO) : 1

    if (target != null && !drag) { ang += (target - ang) * Math.min(1, dt * 2.2); if (Math.abs(target - ang) < 0.003) { target = null; idleUntil = t + 6 } }
    else if (!drag && t > idleUntil && intro >= 1) ang += SPIN * dt

    const c = Math.cos(ang), s = Math.sin(ang), ce = Math.cos(ELEV), se = Math.sin(ELEV)
    for (let i = 0; i < N.length; i++) {
      let [x, y, z] = N[i]
      if (intro < 1) { const k = ease((it - delay[i]) / (INTRO - 0.6)); x = from[i][0] + (x - from[i][0]) * k; y = from[i][1] + (y - from[i][1]) * k; z = from[i][2] + (z - from[i][2]) * k }
      const xr = x * c - y * s, yr = x * s + y * c
      P[i * 3] = ox + yr * scale
      P[i * 3 + 1] = oy - (z * ce - xr * se) * scale * 1.04
      P[i * 3 + 2] = Math.min(1, Math.max(0, (xr * ce + z * se + 1) / 2))
    }
    cx.setTransform(dpr, 0, 0, dpr, 0, 0); cx.clearRect(0, 0, W, H)
    const linkA = INTRO ? Math.max(0, Math.min(1, (it - INTRO + 0.8) / 1.0)) : 1
    const bucket = (d: number) => Math.min(BUCKETS - 1, Math.floor(d * BUCKETS))

    // links, batched by depth so the back is fainter
    cx.lineWidth = 0.9
    for (let k = 0; k < BUCKETS; k++) {
      cx.beginPath()
      for (const [a, b] of E) {
        if (bucket((P[a * 3 + 2] + P[b * 3 + 2]) / 2) !== k) continue
        cx.moveTo(P[a * 3], P[a * 3 + 1]); cx.lineTo(P[b * 3], P[b * 3 + 1])
      }
      cx.strokeStyle = `rgba(120,190,255,${(0.08 + 0.36 * Math.pow((k + 0.5) / BUCKETS, 1.4)) * linkA})`; cx.stroke()
    }
    // links inside alert zones take the status colour
    for (const [a, b] of E) {
      if (!zoneOf[a] || zoneOf[a] !== zoneOf[b]) continue
      const lv = lvl(a); if (!lv) continue
      const w = Math.min(zoneW[a], zoneW[b]), d = (P[a * 3 + 2] + P[b * 3 + 2]) / 2, [r, g, bl] = RGB[lv]
      cx.strokeStyle = `rgba(${r},${g},${bl},${(0.15 + 0.7 * w) * (0.3 + 0.7 * d) * linkA})`; cx.lineWidth = zoneOf[a] === sel ? 1.4 : 1.1
      cx.beginPath(); cx.moveTo(P[a * 3], P[a * 3 + 1]); cx.lineTo(P[b * 3], P[b * 3 + 1]); cx.stroke()
    }
    // neurons
    for (let k = 0; k < BUCKETS; k++) {
      const d = (k + 0.5) / BUCKETS
      for (const w of [false, true]) {
        cx.beginPath()
        for (let i = 0; i < N.length; i++) {
          const di = P[i * 3 + 2]; if (white[i] !== w || bucket(di) !== k || lvl(i)) continue
          const r = 1.1 + 2.1 * di
          cx.moveTo(P[i * 3] + r, P[i * 3 + 1]); cx.arc(P[i * 3], P[i * 3 + 1], r, 0, 6.2832)
        }
        cx.fillStyle = w ? `rgba(225,245,255,${0.3 + 0.7 * d})` : `rgba(105,190,255,${0.35 + 0.65 * d})`; cx.fill()
      }
    }
    for (let i = 0; i < N.length; i++) {
      const lv = lvl(i); if (!lv) continue
      const di = P[i * 3 + 2], [r, g, b] = RGB[lv]
      cx.fillStyle = `rgba(${r},${g},${b},${0.35 + 0.65 * di})`
      cx.beginPath(); cx.arc(P[i * 3], P[i * 3 + 1], 1.3 + 2.3 * di, 0, 6.2832); cx.fill()
    }

    cx.globalCompositeOperation = 'lighter'
    hubs.forEach((i, n) => {
      if (lvl(i)) return
      const d = P[i * 3 + 2], g = (0.55 + 0.45 * Math.sin(t * 0.7 + n * 1.7)) * (0.3 + 0.7 * d), R = 24 + 10 * d
      cx.globalAlpha = g * 0.8 * linkA; cx.drawImage(GLOW, P[i * 3] - R, P[i * 3 + 1] - R, R * 2, R * 2)
    })
    // alert zones breathe, the selected one more strongly
    for (const k of Object.keys(ZC) as DomainId[]) {
      const lv = levels[k]; if (!lv) continue
      const i = ZC[k], d = P[i * 3 + 2], beat = 0.5 + 0.5 * Math.sin(t * (lv === 2 ? 2.2 : 1.4))
      const R = (k === sel ? 70 : 52) * (0.85 + 0.3 * beat) * (0.5 + 0.5 * d)
      cx.globalAlpha = (0.35 + 0.4 * beat) * (0.25 + 0.75 * d) * linkA; cx.drawImage(ZG[lv], P[i * 3] - R, P[i * 3 + 1] - R, R * 2, R * 2)
    }
    for (let i = 0; i < N.length; i++) {
      const age = t - flash[i]; if (!flash[i] || age > 1.6) continue
      const d = P[i * 3 + 2], R = 8 + 10 * age
      cx.globalAlpha = (1 - age / 1.6) * (0.35 + 0.65 * d); cx.drawImage(GLOW, P[i * 3] - R, P[i * 3 + 1] - R, R * 2, R * 2)
    }

    // the clicked region turns green, links and neurons, so its whole extent is visible
    if (picked) {
      const a = Math.min(1, (t - pickedAt) / 0.4)
      cx.globalCompositeOperation = 'source-over'; cx.lineWidth = 1.3
      for (const [p, q] of E) {
        if (REG[p] !== picked || REG[q] !== picked) continue
        cx.globalAlpha = a * (0.25 + 0.75 * (P[p * 3 + 2] + P[q * 3 + 2]) / 2); cx.strokeStyle = 'rgb(110,240,160)'
        cx.beginPath(); cx.moveTo(P[p * 3], P[p * 3 + 1]); cx.lineTo(P[q * 3], P[q * 3 + 1]); cx.stroke()
      }
      cx.fillStyle = 'rgb(150,255,190)'
      for (let i = 0; i < N.length; i++) {
        if (REG[i] !== picked) continue
        const d = P[i * 3 + 2]
        cx.globalAlpha = a * (0.35 + 0.65 * d); cx.beginPath(); cx.arc(P[i * 3], P[i * 3 + 1], 1.4 + 2.4 * d, 0, 6.2832); cx.fill()
      }
      cx.globalCompositeOperation = 'lighter'
      for (let i = 0; i < N.length; i++) {
        if (REG[i] !== picked) continue
        const d = P[i * 3 + 2], R = 8 + 8 * d
        cx.globalAlpha = a * 0.4 * (0.2 + 0.8 * d); cx.drawImage(GREEN, P[i * 3] - R, P[i * 3 + 1] - R, R * 2, R * 2)
      }
    }

    // signals travelling along links
    if (!reduce && intro >= 1) {
      while (pulses.length < 24) newPulse(t)
      if (sel && t - selAt < 5 && rnd() < dt * 6) { // a picked zone sends out extra signals
        const zs: number[] = []; for (let i = 0; i < N.length; i++) if (zoneOf[i] === sel) zs.push(i)
        if (zs.length) newPulse(t, zs[Math.floor(rnd() * zs.length)])
      }
    }
    for (let q = pulses.length - 1; q >= 0; q--) {
      const u = pulses[q]; u.p += u.v * dt
      if (u.p >= 1) {
        flash[u.b] = t
        if (--u.hops <= 0 || !adj[u.b].length) { pulses.splice(q, 1); continue }
        let nx = adj[u.b][Math.floor(rnd() * adj[u.b].length)]
        if (nx === u.a && adj[u.b].length > 1) nx = adj[u.b].find(m => m !== u.a)!
        u.a = u.b; u.b = nx; u.p = 0
      }
      const ax = P[u.a * 3], ay = P[u.a * 3 + 1], bx = P[u.b * 3], by = P[u.b * 3 + 1]
      const x = ax + (bx - ax) * u.p, y = ay + (by - ay) * u.p, d = (P[u.a * 3 + 2] + P[u.b * 3 + 2]) / 2, tp = Math.max(0, u.p - 0.45)
      const gr = cx.createLinearGradient(ax + (bx - ax) * tp, ay + (by - ay) * tp, x, y)
      gr.addColorStop(0, 'rgba(160,225,255,0)'); gr.addColorStop(1, `rgba(200,240,255,${0.4 + 0.6 * d})`)
      cx.globalAlpha = 1; cx.strokeStyle = gr; cx.lineWidth = 1.6
      cx.beginPath(); cx.moveTo(ax + (bx - ax) * tp, ay + (by - ay) * tp); cx.lineTo(x, y); cx.stroke()
      const R = 9 + 7 * d
      cx.globalAlpha = 0.5 + 0.5 * d; cx.drawImage(GLOW, x - R, y - R, R * 2, R * 2); cx.drawImage(SPARK, x - 3, y - 3, 6, 6)
    }
    cx.globalAlpha = 1; cx.globalCompositeOperation = 'source-over'

    // labels for alert zones facing the viewer: dot → thin line → pill
    type Lab = { k: DomainId; lv: 1 | 2; a: number; x: number; y: number; side: number; ly: number }
    const lab: Lab[] = []
    for (const k of Object.keys(ZC) as DomainId[]) {
      const lv = levels[k]; if (!lv) continue
      const i = ZC[k], a = Math.max(0, Math.min(1, (P[i * 3 + 2] - 0.45) / 0.15)) * linkA; if (a <= 0) continue
      const x = P[i * 3], y = P[i * 3 + 1]
      lab.push({ k, lv, a, x, y, side: x < ox ? -1 : 1, ly: y + (y < oy ? -1 : 1) * 18 })
    }
    cx.font = '600 13px Inter, system-ui, sans-serif'
    for (const sd of [-1, 1]) { // keep labels on one side at least 34px apart
      const g = lab.filter(l => l.side === sd).sort((a, b) => a.ly - b.ly)
      for (let j = 1; j < g.length; j++) if (g[j].ly - g[j - 1].ly < 34) g[j].ly = g[j - 1].ly + 34
    }
    for (const l of lab) {
      const [r, g, b] = RGB[l.lv], name = DOMAIN_NAMES[l.k] + ' · ', st = LEVEL_LABEL[l.lv]
      const tw = cx.measureText(name + st).width + 26
      const lx = l.side < 0 ? Math.max(8, ox - scale * 1.08 - tw) : Math.min(W - tw - 8, ox + scale * 1.08)
      const ex = l.side < 0 ? lx + tw : lx
      cx.globalAlpha = l.a
      cx.strokeStyle = `rgba(${r},${g},${b},.75)`; cx.lineWidth = 1
      cx.beginPath(); cx.moveTo(l.x, l.y); cx.lineTo(l.x + (ex - l.x) * 0.35, l.ly); cx.lineTo(ex, l.ly); cx.stroke()
      cx.fillStyle = '#fff'; cx.beginPath(); cx.arc(l.x, l.y, 3.5, 0, 6.2832); cx.fill()
      cx.strokeStyle = `rgb(${r},${g},${b})`; cx.lineWidth = 2; cx.stroke()
      cx.fillStyle = 'rgba(14,28,56,.82)'; cx.strokeStyle = `rgba(${r},${g},${b},${l.k === sel ? 1 : 0.55})`; cx.lineWidth = 1
      cx.beginPath(); cx.roundRect(lx, l.ly - 14, tw, 28, 14); cx.fill(); cx.stroke()
      cx.textBaseline = 'middle'
      cx.fillStyle = '#fff'; cx.fillText(name, lx + 13, l.ly + 1)
      cx.fillStyle = `rgb(${r},${g},${b})`; cx.fillText(st, lx + 13 + cx.measureText(name).width, l.ly + 1)
    }
    cx.globalAlpha = 1
    raf = requestAnimationFrame(frame)
  }
  raf = requestAnimationFrame(frame)

  return () => {
    cancelAnimationFrame(raf); ro.disconnect()
    canvas.removeEventListener('pointerdown', down); canvas.removeEventListener('pointermove', move)
    canvas.removeEventListener('pointerup', up); canvas.removeEventListener('pointercancel', up)
  }
}

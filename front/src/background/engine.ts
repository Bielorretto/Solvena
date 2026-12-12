// Background: a few wide translucent bands that roll over themselves (brighter where they fold thin)
// and faint drifting sparkles. Kept dim so it stays behind the brain and the cards.

const BANDS = [
  { y: 0.30, amp: 0.08, thick: 0.22, freq: 0.75, roll: 0.55, speed: 0.022, ph: 0.0, rgb: [150, 205, 255] },
  { y: 0.86, amp: 0.06, thick: 0.18, freq: 1.05, roll: 0.8, speed: -0.017, ph: 2.4, rgb: [110, 175, 255] },
  { y: 0.60, amp: 0.08, thick: 0.12, freq: 0.5, roll: 0.4, speed: 0.012, ph: 4.2, rgb: [190, 225, 255] },
] as const
const STEP = 4

/** Starts the animation on `canvas`. Returns a stop function. */
export function startWaves(canvas: HTMLCanvasElement): () => void {
  const cx = canvas.getContext('2d')!
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches
  let seed = 3
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  const sparks = Array.from({ length: 140 }, () => ({ x: rnd(), y: 0.1 + rnd() * 0.85, r: 0.6 + rnd() * 1.4, v: 0.004 + rnd() * 0.01, ph: rnd() * 6.28 }))

  let W = 0, H = 0, dpr = 1, raf = 0
  const resize = () => {
    dpr = Math.min(window.devicePixelRatio || 1, 2)
    W = canvas.clientWidth; H = canvas.clientHeight
    canvas.width = W * dpr; canvas.height = H * dpr
  }
  const ro = new ResizeObserver(resize); ro.observe(canvas); resize()

  const frame = (now: number) => {
    const t = reduce ? 0 : now / 1000
    cx.setTransform(dpr, 0, 0, dpr, 0, 0); cx.clearRect(0, 0, W, H)
    cx.globalCompositeOperation = 'lighter'
    for (const b of BANDS) {
      const [R, G, B] = b.rgb, top: [number, number][] = [], bot: [number, number][] = []
      for (let x = -STEP; x <= W + STEP; x += STEP) {
        const u = x / W
        const c = b.y + b.amp * (Math.sin(6.2832 * (u * b.freq + t * b.speed) + b.ph) + 0.35 * Math.sin(6.2832 * (u * b.freq * 2.2 - t * b.speed * 1.4) + b.ph * 1.7))
        // roll: the band turns over itself along x, so its visible thickness goes through zero
        const roll = Math.sin(6.2832 * (u * b.roll - t * b.speed * 0.8) + b.ph * 0.6)
        const h = b.thick * roll * (0.8 + 0.2 * Math.sin(t * 0.3 + b.ph))
        top.push([x, H * (c - h / 2)]); bot.push([x, H * (c + h / 2)])
      }
      // one fill per band with a horizontal gradient: brighter where the band is seen edge-on
      const gr = cx.createLinearGradient(0, 0, W, 0)
      for (let i = 0; i < top.length; i += 4) {
        const th = Math.abs(bot[i][1] - top[i][1]) / (H * b.thick)
        gr.addColorStop(Math.min(1, Math.max(0, top[i][0] / W)), `rgba(${R},${G},${B},${0.035 + 0.11 * Math.pow(1 - Math.min(1, th), 3)})`)
      }
      cx.fillStyle = gr; cx.beginPath()
      top.forEach(([x, y]) => cx.lineTo(x, y))
      for (let i = bot.length - 1; i >= 0; i--) cx.lineTo(bot[i][0], bot[i][1])
      cx.closePath(); cx.fill()
      cx.lineWidth = 1.2; cx.strokeStyle = `rgba(${R},${G},${B},.18)`
      for (const edge of [top, bot]) { cx.beginPath(); edge.forEach(([x, y]) => cx.lineTo(x, y)); cx.stroke() }
    }
    for (const s of sparks) {
      const x = ((s.x + t * s.v) % 1) * W, y = H * (s.y + 0.02 * Math.sin(t * 0.4 + s.ph))
      cx.fillStyle = `rgba(210,235,255,${0.15 + 0.25 * (0.5 + 0.5 * Math.sin(t * 0.9 + s.ph))})`
      cx.beginPath(); cx.arc(x, y, s.r, 0, 6.2832); cx.fill()
    }
    cx.globalCompositeOperation = 'source-over'
    if (!reduce) raf = requestAnimationFrame(frame)
  }
  raf = requestAnimationFrame(frame)
  return () => { cancelAnimationFrame(raf); ro.disconnect() }
}

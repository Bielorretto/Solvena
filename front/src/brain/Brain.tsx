import { useEffect, useRef, useState } from 'react'
import { startBrain, type BrainState } from './engine'
import { REGION_INFO, type RegionId } from './regions'

export function Brain(props: BrainState) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const state = useRef(props)
  const [tip, setTip] = useState<{ k: RegionId; x: number; y: number } | null>(null)
  useEffect(() => { state.current = props }) // the animation reads the latest props each frame, without restarting
  useEffect(() => startBrain(canvas.current!, () => state.current, (k, x, y) => setTip(k && { k, x: Math.max(140, Math.min(x, canvas.current!.clientWidth - 140)), y: Math.max(150, y) })), [])
  return (
    <>
      <canvas
        ref={canvas}
        className="brain"
        role="img"
        aria-label="Cerveau en réseau de neurones : les zones en couleur correspondent aux domaines en alerte. Cliquez sur une partie du cerveau pour savoir à quoi elle sert."
      />
      {!tip && <p className="brain-hint">Cliquez sur le cerveau pour découvrir à quoi sert chaque partie</p>}
      {tip && (
        <div className="zone-tip" role="status" style={{ left: tip.x, top: tip.y }}>
          <span className="zone-tip-area">{REGION_INFO[tip.k].name}</span>
          {REGION_INFO[tip.k].text}
        </div>
      )}
    </>
  )
}

import { useEffect, useRef } from 'react'
import { startWaves } from './engine'

export function Waves() {
  const canvas = useRef<HTMLCanvasElement>(null)
  useEffect(() => startWaves(canvas.current!), [])
  return <canvas ref={canvas} className="waves" aria-hidden="true" />
}

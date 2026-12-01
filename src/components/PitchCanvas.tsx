import { useEffect, useRef } from 'react'
import { createView, drawScene } from '../lib/drawPitch'
import type { PoseMap } from '../lib/script'

type Props = {
  poses: PoseMap
  className?: string
}

export function PitchCanvas({ poses, className }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const posesRef = useRef(poses)
  posesRef.current = poses

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    let raf = 0
    let disposed = false

    const paint = () => {
      if (disposed) return
      const parent = canvas.parentElement
      const cssW = parent?.clientWidth || 800
      const cssH = parent?.clientHeight || 520
      const dpr = Math.min(window.devicePixelRatio || 1, 2)
      const w = Math.max(320, Math.floor(cssW))
      const h = Math.max(280, Math.floor(cssH))
      if (canvas.width !== Math.floor(w * dpr) || canvas.height !== Math.floor(h * dpr)) {
        canvas.width = Math.floor(w * dpr)
        canvas.height = Math.floor(h * dpr)
        canvas.style.width = `${w}px`
        canvas.style.height = `${h}px`
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      const view = createView(w, h)
      drawScene(ctx, view, posesRef.current)
    }

    const loop = () => {
      paint()
      raf = requestAnimationFrame(loop)
    }
    loop()

    const ro = new ResizeObserver(() => paint())
    if (canvas.parentElement) ro.observe(canvas.parentElement)

    return () => {
      disposed = true
      cancelAnimationFrame(raf)
      ro.disconnect()
    }
  }, [])

  return (
    <canvas
      ref={canvasRef}
      className={className}
      role="img"
      aria-label="Hřiště u brány s úhlem střely"
    />
  )
}

import { useEffect, useRef } from 'react'
import type { ObjectKey } from '../lib/constants'
import {
  createView,
  drawScene,
  pickEntity,
  toWorld,
  type ViewTransform,
} from '../lib/drawPitch'
import type { Entity } from '../lib/entities'
import { entitiesToPoses } from '../lib/entities'

type Props = {
  entities: Entity[]
  selectedId: ObjectKey | null
  className?: string
  onSelect: (id: ObjectKey | null) => void
  onMove: (id: ObjectKey, x: number, y: number) => void
  onInteractStart?: () => void
}

export function PitchCanvas({
  entities,
  selectedId,
  className,
  onSelect,
  onMove,
  onInteractStart,
}: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const entitiesRef = useRef(entities)
  const selectedRef = useRef(selectedId)
  const viewRef = useRef<ViewTransform | null>(null)
  const dragIdRef = useRef<ObjectKey | null>(null)
  const pointerIdRef = useRef<number | null>(null)
  const activeInputRef = useRef<'pointer' | 'touch' | 'mouse' | null>(null)
  const callbacksRef = useRef({ onSelect, onMove, onInteractStart })

  useEffect(() => {
    entitiesRef.current = entities
    selectedRef.current = selectedId
  }, [entities, selectedId])

  useEffect(() => {
    callbacksRef.current = { onSelect, onMove, onInteractStart }
  }, [onSelect, onMove, onInteractStart])

  useEffect(() => {
    const el = canvasRef.current
    if (!el) return
    const canvas = el
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    let raf = 0
    let disposed = false

    const paint = () => {
      if (disposed) return
      const parent = canvas.parentElement
      const cssW = parent?.clientWidth || 800
      const cssH = parent?.clientHeight || 520
      const dpr = Math.min(window.devicePixelRatio || 1, 2.5)
      const w = Math.max(320, Math.floor(cssW))
      const h = Math.max(280, Math.floor(cssH))
      if (
        canvas.width !== Math.floor(w * dpr) ||
        canvas.height !== Math.floor(h * dpr)
      ) {
        canvas.width = Math.floor(w * dpr)
        canvas.height = Math.floor(h * dpr)
        canvas.style.width = `${w}px`
        canvas.style.height = `${h}px`
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      const view = createView(w, h)
      viewRef.current = view
      const ents = entitiesRef.current
      drawScene(ctx, view, entitiesToPoses(ents), {
        entities: ents,
        selectedId: selectedRef.current,
      })
    }

    const loop = () => {
      paint()
      raf = requestAnimationFrame(loop)
    }
    loop()

    const ro = new ResizeObserver(() => paint())
    if (canvas.parentElement) ro.observe(canvas.parentElement)

    function eventPos(ev: PointerEvent | TouchEvent | MouseEvent) {
      const rect = canvas.getBoundingClientRect()
      let clientX: number
      let clientY: number
      if ('touches' in ev && ev.touches.length) {
        clientX = ev.touches[0].clientX
        clientY = ev.touches[0].clientY
      } else if ('changedTouches' in ev && ev.changedTouches.length) {
        clientX = ev.changedTouches[0].clientX
        clientY = ev.changedTouches[0].clientY
      } else {
        const me = ev as MouseEvent
        clientX = me.clientX
        clientY = me.clientY
      }
      return { x: clientX - rect.left, y: clientY - rect.top }
    }

    function beginDrag(
      ev: PointerEvent | TouchEvent | MouseEvent,
      inputKind: 'pointer' | 'touch' | 'mouse',
    ) {
      if (
        activeInputRef.current &&
        activeInputRef.current !== inputKind &&
        dragIdRef.current != null
      ) {
        return
      }
      const view = viewRef.current
      if (!view) return
      callbacksRef.current.onInteractStart?.()
      const pos = eventPos(ev)
      const hit = pickEntity(view, entitiesRef.current, pos.x, pos.y)
      if (!hit) {
        if (selectedRef.current) callbacksRef.current.onSelect(null)
        return
      }
      activeInputRef.current = inputKind
      dragIdRef.current = hit.id
      pointerIdRef.current =
        'pointerId' in ev && typeof ev.pointerId === 'number'
          ? ev.pointerId
          : null
      if (hit.kind === 'att' || hit.kind === 'ball') {
        callbacksRef.current.onSelect(hit.id)
      }
      canvas.classList.add('dragging')
      if ('cancelable' in ev && ev.cancelable) ev.preventDefault()
      if (
        inputKind === 'pointer' &&
        canvas.setPointerCapture &&
        'pointerId' in ev &&
        typeof ev.pointerId === 'number'
      ) {
        try {
          canvas.setPointerCapture(ev.pointerId)
        } catch {
          /* ignore */
        }
      }
    }

    function moveDrag(
      ev: PointerEvent | TouchEvent | MouseEvent,
      inputKind: 'pointer' | 'touch' | 'mouse',
    ) {
      if (dragIdRef.current == null) return
      if (activeInputRef.current && activeInputRef.current !== inputKind) return
      if (
        'pointerId' in ev &&
        typeof ev.pointerId === 'number' &&
        pointerIdRef.current != null &&
        ev.pointerId !== pointerIdRef.current
      ) {
        return
      }
      const view = viewRef.current
      if (!view) return
      const pos = eventPos(ev)
      const w = toWorld(view, pos.x, pos.y)
      callbacksRef.current.onMove(dragIdRef.current, w.x, w.y)
      if ('cancelable' in ev && ev.cancelable) ev.preventDefault()
    }

    function endDrag(
      ev: PointerEvent | TouchEvent | MouseEvent | null,
      inputKind: 'pointer' | 'touch' | 'mouse',
    ) {
      if (dragIdRef.current == null) return
      if (activeInputRef.current && activeInputRef.current !== inputKind) return
      if (
        ev &&
        'pointerId' in ev &&
        typeof ev.pointerId === 'number' &&
        pointerIdRef.current != null &&
        ev.pointerId !== pointerIdRef.current
      ) {
        return
      }
      dragIdRef.current = null
      pointerIdRef.current = null
      activeInputRef.current = null
      canvas.classList.remove('dragging')
      if (ev && 'cancelable' in ev && ev.cancelable) ev.preventDefault()
    }

    const cleanups: Array<() => void> = []

    if (typeof window.PointerEvent !== 'undefined') {
      const onDown = (ev: PointerEvent) => beginDrag(ev, 'pointer')
      const onMove = (ev: PointerEvent) => moveDrag(ev, 'pointer')
      const onUp = (ev: PointerEvent) => endDrag(ev, 'pointer')
      canvas.addEventListener('pointerdown', onDown)
      canvas.addEventListener('pointermove', onMove)
      canvas.addEventListener('pointerup', onUp)
      canvas.addEventListener('pointercancel', onUp)
      cleanups.push(() => {
        canvas.removeEventListener('pointerdown', onDown)
        canvas.removeEventListener('pointermove', onMove)
        canvas.removeEventListener('pointerup', onUp)
        canvas.removeEventListener('pointercancel', onUp)
      })
    } else {
      const onTouchStart = (ev: TouchEvent) => {
        if (ev.touches.length !== 1) return
        beginDrag(ev, 'touch')
      }
      const onTouchMove = (ev: TouchEvent) => moveDrag(ev, 'touch')
      const onTouchEnd = (ev: TouchEvent) => endDrag(ev, 'touch')
      const onMouseDown = (ev: MouseEvent) => beginDrag(ev, 'mouse')
      const onMouseMove = (ev: MouseEvent) => moveDrag(ev, 'mouse')
      const onMouseUp = (ev: MouseEvent) => endDrag(ev, 'mouse')
      canvas.addEventListener('touchstart', onTouchStart, { passive: false })
      canvas.addEventListener('touchmove', onTouchMove, { passive: false })
      canvas.addEventListener('touchend', onTouchEnd, { passive: false })
      canvas.addEventListener('touchcancel', onTouchEnd, { passive: false })
      canvas.addEventListener('mousedown', onMouseDown)
      window.addEventListener('mousemove', onMouseMove)
      window.addEventListener('mouseup', onMouseUp)
      cleanups.push(() => {
        canvas.removeEventListener('touchstart', onTouchStart)
        canvas.removeEventListener('touchmove', onTouchMove)
        canvas.removeEventListener('touchend', onTouchEnd)
        canvas.removeEventListener('touchcancel', onTouchEnd)
        canvas.removeEventListener('mousedown', onMouseDown)
        window.removeEventListener('mousemove', onMouseMove)
        window.removeEventListener('mouseup', onMouseUp)
      })
    }

    return () => {
      disposed = true
      cancelAnimationFrame(raf)
      ro.disconnect()
      for (const c of cleanups) c()
    }
  }, [])

  return (
    <canvas
      ref={canvasRef}
      className={className}
      role="img"
      aria-label="Fotbalové hřiště — přetahuj hráče a míč"
      style={{ touchAction: 'none', cursor: 'grab' }}
    />
  )
}

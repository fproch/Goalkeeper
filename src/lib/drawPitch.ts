import {
  BALL_RADIUS,
  GOAL_AREA_DEPTH,
  GOAL_AREA_WIDTH,
  GOAL_CENTER_X,
  LEFT_POST_X,
  OBJECT_KEYS,
  PENALTY_ARC_R,
  PENALTY_AREA_DEPTH,
  PENALTY_AREA_WIDTH,
  PENALTY_SPOT,
  PITCH_DEPTH,
  PITCH_WIDTH,
  PLAYER_RADIUS,
  RIGHT_POST_X,
  type ObjectKey,
} from './constants'
import { computeAngleCones, type Interval, type Point } from './angles'
import type { PoseMap } from './script'

export type ViewTransform = {
  scale: number
  offsetX: number
  offsetY: number
  width: number
  height: number
}

/** Map pitch meters → canvas pixels (goal at bottom of canvas). */
export function createView(
  canvasW: number,
  canvasH: number,
  pad = 18,
): ViewTransform {
  const usableW = canvasW - pad * 2
  const usableH = canvasH - pad * 2
  const scale = Math.min(usableW / PITCH_WIDTH, usableH / PITCH_DEPTH)
  const contentW = PITCH_WIDTH * scale
  const contentH = PITCH_DEPTH * scale
  return {
    scale,
    offsetX: (canvasW - contentW) / 2,
    // Prefer the top of the panel so leftover height sits below the pitch,
    // closer to the playback controls rather than as empty sky above.
    offsetY: pad + Math.max(0, (usableH - contentH) * 0.12),
    width: canvasW,
    height: canvasH,
  }
}

export function toScreen(view: ViewTransform, x: number, y: number): Point {
  return {
    x: view.offsetX + x * view.scale,
    // Flip Y so y=0 (goal line) is at the bottom of the pitch rect
    y: view.offsetY + (PITCH_DEPTH - y) * view.scale,
  }
}

function strokeRoundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  const rr = Math.min(r, w / 2, h / 2)
  ctx.beginPath()
  ctx.moveTo(x + rr, y)
  ctx.arcTo(x + w, y, x + w, y + h, rr)
  ctx.arcTo(x + w, y + h, x, y + h, rr)
  ctx.arcTo(x, y + h, x, y, rr)
  ctx.arcTo(x, y, x + w, y, rr)
  ctx.closePath()
  ctx.stroke()
}

function drawGrass(ctx: CanvasRenderingContext2D, view: ViewTransform) {
  const origin = toScreen(view, 0, PITCH_DEPTH)
  const w = PITCH_WIDTH * view.scale
  const h = PITCH_DEPTH * view.scale

  const g = ctx.createLinearGradient(origin.x, origin.y, origin.x, origin.y + h)
  g.addColorStop(0, '#2f8f4c')
  g.addColorStop(0.45, '#278244')
  g.addColorStop(1, '#1f6b38')
  ctx.fillStyle = g
  ctx.fillRect(origin.x, origin.y, w, h)

  // Mowing stripes
  const stripeW = 3.4 * view.scale
  for (let i = 0; i < PITCH_WIDTH / 3.4; i++) {
    if (i % 2 === 0) continue
    ctx.fillStyle = 'rgba(255,255,255,0.045)'
    ctx.fillRect(origin.x + i * stripeW, origin.y, stripeW, h)
  }

  // Soft vignette
  const vg = ctx.createRadialGradient(
    origin.x + w / 2,
    origin.y + h * 0.7,
    h * 0.2,
    origin.x + w / 2,
    origin.y + h * 0.55,
    h * 0.95,
  )
  vg.addColorStop(0, 'rgba(0,0,0,0)')
  vg.addColorStop(1, 'rgba(8,40,18,0.22)')
  ctx.fillStyle = vg
  ctx.fillRect(origin.x, origin.y, w, h)
}

function lineStyle(ctx: CanvasRenderingContext2D, view: ViewTransform) {
  ctx.strokeStyle = 'rgba(238,244,234,0.92)'
  ctx.lineWidth = Math.max(1.2, view.scale * 0.12)
  ctx.lineJoin = 'round'
  ctx.lineCap = 'round'
}

function drawMarkings(ctx: CanvasRenderingContext2D, view: ViewTransform) {
  lineStyle(ctx, view)

  // Outer boundary
  const tl = toScreen(view, 0, PITCH_DEPTH)
  ctx.strokeRect(
    tl.x,
    tl.y,
    PITCH_WIDTH * view.scale,
    PITCH_DEPTH * view.scale,
  )

  // Goal line emphasis
  const gl0 = toScreen(view, 0, 0)
  const gl1 = toScreen(view, PITCH_WIDTH, 0)
  ctx.beginPath()
  ctx.moveTo(gl0.x, gl0.y)
  ctx.lineTo(gl1.x, gl1.y)
  ctx.stroke()

  // Penalty area
  const penLeft = GOAL_CENTER_X - PENALTY_AREA_WIDTH / 2
  const penTL = toScreen(view, penLeft, PENALTY_AREA_DEPTH)
  ctx.strokeRect(
    penTL.x,
    penTL.y,
    PENALTY_AREA_WIDTH * view.scale,
    PENALTY_AREA_DEPTH * view.scale,
  )

  // Goal area
  const gaLeft = GOAL_CENTER_X - GOAL_AREA_WIDTH / 2
  const gaTL = toScreen(view, gaLeft, GOAL_AREA_DEPTH)
  ctx.strokeRect(
    gaTL.x,
    gaTL.y,
    GOAL_AREA_WIDTH * view.scale,
    GOAL_AREA_DEPTH * view.scale,
  )

  // Penalty spot
  const spot = toScreen(view, PENALTY_SPOT.x, PENALTY_SPOT.y)
  ctx.fillStyle = 'rgba(238,244,234,0.95)'
  ctx.beginPath()
  ctx.arc(spot.x, spot.y, Math.max(2, view.scale * 0.18), 0, Math.PI * 2)
  ctx.fill()

  // Penalty arc (only the part outside the penalty area)
  ctx.beginPath()
  const steps = 48
  let started = false
  for (let i = 0; i <= steps; i++) {
    const ang = Math.PI - (Math.PI * i) / steps // upper semicircle in pitch space
    const px = PENALTY_SPOT.x + Math.cos(ang) * PENALTY_ARC_R
    const py = PENALTY_SPOT.y + Math.sin(ang) * PENALTY_ARC_R
    if (py <= PENALTY_AREA_DEPTH + 0.02) continue
    const s = toScreen(view, px, py)
    if (!started) {
      ctx.moveTo(s.x, s.y)
      started = true
    } else {
      ctx.lineTo(s.x, s.y)
    }
  }
  ctx.stroke()

  // Goal mouth + posts
  const postL = toScreen(view, LEFT_POST_X, 0)
  const postR = toScreen(view, RIGHT_POST_X, 0)
  const goalDepth = 1.8 * view.scale
  ctx.fillStyle = 'rgba(20,30,24,0.55)'
  ctx.fillRect(postL.x, postL.y, postR.x - postL.x, goalDepth)

  ctx.strokeStyle = '#f4f7f2'
  ctx.lineWidth = Math.max(2.5, view.scale * 0.22)
  ctx.beginPath()
  ctx.moveTo(postL.x, postL.y + goalDepth)
  ctx.lineTo(postL.x, postL.y)
  ctx.lineTo(postR.x, postR.y)
  ctx.lineTo(postR.x, postR.y + goalDepth)
  ctx.stroke()

  // Net hint
  ctx.strokeStyle = 'rgba(255,255,255,0.25)'
  ctx.lineWidth = 1
  const netCols = 6
  for (let i = 1; i < netCols; i++) {
    const x = postL.x + ((postR.x - postL.x) * i) / netCols
    ctx.beginPath()
    ctx.moveTo(x, postL.y)
    ctx.lineTo(x, postL.y + goalDepth)
    ctx.stroke()
  }
}

function fillCone(
  ctx: CanvasRenderingContext2D,
  view: ViewTransform,
  ball: Point,
  segment: Interval,
  fill: string,
) {
  const b = toScreen(view, ball.x, ball.y)
  const a = toScreen(view, segment.a, 0)
  const c = toScreen(view, segment.b, 0)
  ctx.beginPath()
  ctx.moveTo(b.x, b.y)
  ctx.lineTo(a.x, a.y)
  ctx.lineTo(c.x, c.y)
  ctx.closePath()
  ctx.fillStyle = fill
  ctx.fill()
}

function drawAngleCone(
  ctx: CanvasRenderingContext2D,
  view: ViewTransform,
  ball: Point,
  blockers: Point[],
) {
  const { free, blocked, full } = computeAngleCones(ball, blockers)

  // Full potential angle (dim)
  fillCone(ctx, view, ball, full, 'rgba(255, 220, 80, 0.12)')

  // Blocked slices
  for (const seg of blocked) {
    fillCone(ctx, view, ball, seg, 'rgba(40, 20, 10, 0.28)')
  }

  // Free yellow cone — the training cue
  for (const seg of free) {
    fillCone(ctx, view, ball, seg, 'rgba(245, 197, 24, 0.48)')
  }

  // Outline free edges
  ctx.strokeStyle = 'rgba(255, 214, 60, 0.9)'
  ctx.lineWidth = Math.max(1.5, view.scale * 0.1)
  const b = toScreen(view, ball.x, ball.y)
  for (const seg of free) {
    const a = toScreen(view, seg.a, 0)
    const c = toScreen(view, seg.b, 0)
    ctx.beginPath()
    ctx.moveTo(b.x, b.y)
    ctx.lineTo(a.x, a.y)
    ctx.moveTo(b.x, b.y)
    ctx.lineTo(c.x, c.y)
    ctx.stroke()
  }

  // Highlight free goal mouth
  for (const seg of free) {
    const a = toScreen(view, seg.a, 0)
    const c = toScreen(view, seg.b, 0)
    ctx.strokeStyle = '#f5c518'
    ctx.lineWidth = Math.max(3, view.scale * 0.28)
    ctx.beginPath()
    ctx.moveTo(a.x, a.y)
    ctx.lineTo(c.x, c.y)
    ctx.stroke()
  }
}

const COLORS: Record<ObjectKey, string> = {
  ball: '#f7f7f7',
  gk: '#f0b429',
  def1: '#2b6cb0',
  def2: '#2b6cb0',
  def3: '#2b6cb0',
  def4: '#2b6cb0',
  att1: '#c53030',
  att2: '#c53030',
  att3: '#c53030',
}

const SHORT: Record<ObjectKey, string> = {
  ball: '',
  gk: 'GK',
  def1: 'D1',
  def2: 'D2',
  def3: 'D3',
  def4: 'D4',
  att1: 'A1',
  att2: 'A2',
  att3: 'A3',
}

function drawEntity(
  ctx: CanvasRenderingContext2D,
  view: ViewTransform,
  key: ObjectKey,
  pose: Point,
) {
  const p = toScreen(view, pose.x, pose.y)
  if (key === 'ball') {
    const r = Math.max(4, BALL_RADIUS * view.scale)
    ctx.beginPath()
    ctx.arc(p.x, p.y, r, 0, Math.PI * 2)
    ctx.fillStyle = COLORS.ball
    ctx.fill()
    ctx.strokeStyle = 'rgba(20,20,20,0.55)'
    ctx.lineWidth = 1.2
    ctx.stroke()
    // simple panel hint
    ctx.strokeStyle = 'rgba(30,30,30,0.35)'
    ctx.beginPath()
    ctx.arc(p.x, p.y, r * 0.55, 0.2, Math.PI * 1.1)
    ctx.stroke()
    return
  }

  const r = Math.max(8, PLAYER_RADIUS * view.scale)
  // Shadow
  ctx.fillStyle = 'rgba(0,0,0,0.22)'
  ctx.beginPath()
  ctx.ellipse(p.x, p.y + r * 0.55, r * 0.75, r * 0.28, 0, 0, Math.PI * 2)
  ctx.fill()

  ctx.beginPath()
  ctx.arc(p.x, p.y, r, 0, Math.PI * 2)
  ctx.fillStyle = COLORS[key]
  ctx.fill()
  ctx.strokeStyle = 'rgba(255,255,255,0.55)'
  ctx.lineWidth = 1.5
  ctx.stroke()

  if (key === 'gk') {
    // Jersey stripe
    ctx.strokeStyle = 'rgba(80,40,0,0.35)'
    ctx.lineWidth = 2
    ctx.beginPath()
    ctx.moveTo(p.x - r * 0.55, p.y)
    ctx.lineTo(p.x + r * 0.55, p.y)
    ctx.stroke()
  }

  ctx.fillStyle = key.startsWith('def') ? '#eef5ff' : '#fff5f5'
  if (key === 'gk') ctx.fillStyle = '#3a2200'
  ctx.font = `700 ${Math.max(9, r * 0.85)}px "Barlow Condensed", sans-serif`
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText(SHORT[key], p.x, p.y + 0.5)
}

export function drawScene(
  ctx: CanvasRenderingContext2D,
  view: ViewTransform,
  poses: PoseMap,
) {
  ctx.clearRect(0, 0, view.width, view.height)

  // Frame / mat
  strokeRoundRect(ctx, 8, 8, view.width - 16, view.height - 16, 16)
  ctx.strokeStyle = 'rgba(30,60,40,0.15)'
  ctx.lineWidth = 1

  drawGrass(ctx, view)
  drawMarkings(ctx, view)

  const ball = poses.ball
  if (ball) {
    const blockers: Point[] = []
    for (const key of OBJECT_KEYS) {
      if (!key.startsWith('def')) continue
      const p = poses[key]
      if (p) blockers.push(p)
    }
    // GK can also occupy space but cone is about shooters' view past defenders;
    // include GK as optional secondary occluder near the line.
    if (poses.gk) blockers.push(poses.gk)
    drawAngleCone(ctx, view, ball, blockers)
  }

  // Draw order: defenders, attackers, gk, ball on top
  const order: ObjectKey[] = [
    'def1',
    'def2',
    'def3',
    'def4',
    'att1',
    'att2',
    'att3',
    'gk',
    'ball',
  ]
  for (const key of order) {
    const pose = poses[key]
    if (pose) drawEntity(ctx, view, key, pose)
  }

  // Scale bar
  const barM = 5
  const bar = toScreen(view, 2, 2.2)
  ctx.fillStyle = 'rgba(255,255,255,0.85)'
  ctx.fillRect(bar.x, bar.y, barM * view.scale, 3)
  ctx.font = '600 11px "Source Sans 3", sans-serif'
  ctx.textAlign = 'left'
  ctx.textBaseline = 'bottom'
  ctx.fillText(`${barM} m`, bar.x, bar.y - 3)
}

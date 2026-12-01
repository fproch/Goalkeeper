import {
  CORNER_R,
  GOAL_AREA_DEPTH,
  GOAL_AREA_WIDTH,
  GOAL_CENTER_X,
  GOAL_NET_DEPTH,
  KIND_LABELS,
  LEFT_POST_X,
  LINE_WIDTH_M,
  MARGIN_M,
  OBJECT_KEYS,
  PENALTY_ARC_R,
  PENALTY_AREA_DEPTH,
  PENALTY_AREA_WIDTH,
  PENALTY_SPOT,
  PITCH_DEPTH,
  PITCH_WIDTH,
  PLAYER_RADIUS_M,
  RIGHT_POST_X,
  type ObjectKey,
} from './constants'
import {
  computeVisibilityFrom,
  type Point,
  type Visibility,
} from './angles'
import type { Entity } from './entities'
import { kindOf } from './entities'
import type { PoseMap } from './script'

export type ViewTransform = {
  scale: number
  offsetX: number
  offsetY: number
  width: number
  height: number
}

export type SceneOptions = {
  selectedId?: ObjectKey | null
  entities?: Entity[]
}

/** Map pitch meters → canvas pixels (goal at bottom of canvas). */
export function createView(
  canvasW: number,
  canvasH: number,
): ViewTransform {
  const padY = Math.max(MARGIN_M, GOAL_NET_DEPTH)
  const worldW = PITCH_WIDTH + MARGIN_M * 2
  const worldH = PITCH_DEPTH + padY * 2
  const scale = Math.min(canvasW / worldW, canvasH / worldH)
  return {
    scale,
    offsetX: (canvasW - PITCH_WIDTH * scale) / 2,
    offsetY: (canvasH - PITCH_DEPTH * scale) / 2,
    width: canvasW,
    height: canvasH,
  }
}

export function toScreen(view: ViewTransform, x: number, y: number): Point {
  return {
    x: view.offsetX + x * view.scale,
    y: view.offsetY + (PITCH_DEPTH - y) * view.scale,
  }
}

export function toWorld(view: ViewTransform, sx: number, sy: number): Point {
  return {
    x: (sx - view.offsetX) / view.scale,
    y: PITCH_DEPTH - (sy - view.offsetY) / view.scale,
  }
}

function strokeRectM(
  ctx: CanvasRenderingContext2D,
  view: ViewTransform,
  x: number,
  y: number,
  w: number,
  h: number,
) {
  const p0 = toScreen(view, x, y + h)
  ctx.strokeRect(p0.x, p0.y, w * view.scale, h * view.scale)
}

function arcM(
  ctx: CanvasRenderingContext2D,
  view: ViewTransform,
  x: number,
  y: number,
  r: number,
  a0: number,
  a1: number,
) {
  const p = toScreen(view, x, y)
  ctx.beginPath()
  ctx.arc(p.x, p.y, r * view.scale, -a1, -a0, false)
  ctx.stroke()
}

function drawGrass(ctx: CanvasRenderingContext2D, view: ViewTransform) {
  ctx.fillStyle = '#2f8a40'
  ctx.fillRect(0, 0, view.width, view.height)

  const stripeW = 5
  for (let x = 0; x < PITCH_WIDTH; x += stripeW) {
    const p0 = toScreen(view, x, PITCH_DEPTH)
    const p1 = toScreen(view, Math.min(x + stripeW, PITCH_WIDTH), 0)
    ctx.fillStyle = Math.floor(x / stripeW) % 2 === 0 ? '#3d9e4f' : '#379449'
    ctx.fillRect(p0.x, p0.y, p1.x - p0.x, p1.y - p0.y)
  }
}

function drawMarkings(ctx: CanvasRenderingContext2D, view: ViewTransform) {
  ctx.strokeStyle = '#f3f7f1'
  ctx.lineWidth = Math.max(1.5, view.scale * LINE_WIDTH_M)
  ctx.lineJoin = 'round'

  strokeRectM(ctx, view, 0, 0, PITCH_WIDTH, PITCH_DEPTH)

  const penX = LEFT_POST_X - (PENALTY_AREA_WIDTH - (RIGHT_POST_X - LEFT_POST_X)) / 2
  strokeRectM(ctx, view, penX, 0, PENALTY_AREA_WIDTH, PENALTY_AREA_DEPTH)

  const gaX = LEFT_POST_X - (GOAL_AREA_WIDTH - (RIGHT_POST_X - LEFT_POST_X)) / 2
  strokeRectM(ctx, view, gaX, 0, GOAL_AREA_WIDTH, GOAL_AREA_DEPTH)

  const ps = toScreen(view, PENALTY_SPOT.x, PENALTY_SPOT.y)
  ctx.fillStyle = '#f3f7f1'
  ctx.beginPath()
  ctx.arc(ps.x, ps.y, Math.max(2.5, view.scale * 0.18), 0, Math.PI * 2)
  ctx.fill()

  {
    const penBoxTop = PENALTY_AREA_DEPTH
    const dx = Math.sqrt(
      Math.max(
        0,
        PENALTY_ARC_R * PENALTY_ARC_R -
          (penBoxTop - PENALTY_SPOT.y) * (penBoxTop - PENALTY_SPOT.y),
      ),
    )
    const a0 = Math.atan2(penBoxTop - PENALTY_SPOT.y, -dx)
    const a1 = Math.atan2(penBoxTop - PENALTY_SPOT.y, dx)
    ctx.beginPath()
    for (let i = 0; i <= 32; i++) {
      const t = i / 32
      const a = a0 + (a1 - a0) * t
      const wx = GOAL_CENTER_X + PENALTY_ARC_R * Math.cos(a)
      const wy = PENALTY_SPOT.y + PENALTY_ARC_R * Math.sin(a)
      const p = toScreen(view, wx, wy)
      if (i === 0) ctx.moveTo(p.x, p.y)
      else ctx.lineTo(p.x, p.y)
    }
    ctx.stroke()
  }

  const gL = toScreen(view, LEFT_POST_X, 0)
  const gR = toScreen(view, RIGHT_POST_X, 0)
  const depth = GOAL_NET_DEPTH * view.scale
  ctx.fillStyle = 'rgba(255,255,255,0.18)'
  ctx.fillRect(gL.x, gL.y, gR.x - gL.x, depth)
  ctx.strokeStyle = '#f8faf7'
  ctx.lineWidth = Math.max(3, view.scale * 0.2)
  ctx.beginPath()
  ctx.moveTo(gL.x, gL.y + depth)
  ctx.lineTo(gL.x, gL.y)
  ctx.lineTo(gR.x, gR.y)
  ctx.lineTo(gR.x, gR.y + depth)
  ctx.stroke()

  arcM(ctx, view, 0, 0, CORNER_R, 0, Math.PI / 2)
  arcM(ctx, view, PITCH_WIDTH, 0, CORNER_R, Math.PI / 2, Math.PI)
}

type ConeStyle = 'ball' | 'ballSoft' | 'attacker'

function drawConeAndBlocks(
  ctx: CanvasRenderingContext2D,
  view: ViewTransform,
  vis: Visibility,
  opts: { cone?: ConeStyle; emphasize?: boolean; blockedRays?: boolean },
) {
  if (!vis.valid || !vis.shooter) return
  const cone = opts.cone ?? 'ball'
  const emphasize = !!opts.emphasize
  const sh = vis.shooter
  const origin = toScreen(view, sh.x, sh.y)
  const L = toScreen(view, LEFT_POST_X, 0)
  const R = toScreen(view, RIGHT_POST_X, 0)
  const boost = emphasize ? 1.4 : 1

  ctx.beginPath()
  ctx.moveTo(origin.x, origin.y)
  ctx.lineTo(L.x, L.y)
  ctx.lineTo(R.x, R.y)
  ctx.closePath()
  if (cone === 'ball') ctx.fillStyle = 'rgba(255, 230, 80, 0.30)'
  else if (cone === 'ballSoft') ctx.fillStyle = 'rgba(255, 230, 80, 0.12)'
  else ctx.fillStyle = `rgba(255, 120, 70, ${(0.11 * boost).toFixed(3)})`
  ctx.fill()

  if (cone === 'ball') {
    ctx.strokeStyle = 'rgba(255, 245, 160, 0.95)'
    ctx.lineWidth = Math.max(2, view.scale * 0.08)
  } else if (cone === 'ballSoft') {
    ctx.strokeStyle = 'rgba(255, 245, 160, 0.45)'
    ctx.lineWidth = Math.max(1.2, view.scale * 0.05)
  } else {
    ctx.strokeStyle = `rgba(255, 140, 90, ${(0.5 * boost).toFixed(3)})`
    ctx.lineWidth = Math.max(1.2, view.scale * (emphasize ? 0.07 : 0.045))
  }
  ctx.beginPath()
  ctx.moveTo(origin.x, origin.y)
  ctx.lineTo(L.x, L.y)
  ctx.moveTo(origin.x, origin.y)
  ctx.lineTo(R.x, R.y)
  ctx.stroke()

  if (opts.blockedRays && vis.blocked.length) {
    ctx.lineWidth = 1.25
    ctx.setLineDash([6, 5])
    ctx.strokeStyle =
      cone === 'attacker'
        ? 'rgba(220, 90, 40, 0.40)'
        : 'rgba(228, 87, 46, 0.55)'
    for (const seg of vis.blocked) {
      const pa = toScreen(view, seg.a, 0)
      const pc = toScreen(view, seg.b, 0)
      ctx.beginPath()
      ctx.moveTo(origin.x, origin.y)
      ctx.lineTo(pa.x, pa.y)
      ctx.moveTo(origin.x, origin.y)
      ctx.lineTo(pc.x, pc.y)
      ctx.stroke()
    }
    ctx.setLineDash([])
  }
}

/** Dual horizontal bands: upper = Míč, lower = selected Útočník. */
function drawDualGoalStrip(
  ctx: CanvasRenderingContext2D,
  view: ViewTransform,
  ballVis: Visibility,
  attVis: Visibility | null,
) {
  const L = toScreen(view, LEFT_POST_X, 0)
  const R = toScreen(view, RIGHT_POST_X, 0)
  const totalThick = Math.max(16, view.scale * 1.05)
  const bandH = totalThick / 2
  const gap = 1
  const yBall = L.y - bandH / 2 - gap / 2
  const yAtt = L.y + bandH / 2 + gap / 2

  function paintBand(
    vis: Visibility | null,
    yMid: number,
    bandThick: number,
    active: boolean,
  ) {
    ctx.fillStyle = active ? 'rgba(255,255,255,0.18)' : 'rgba(255,255,255,0.08)'
    ctx.fillRect(L.x, yMid - bandThick / 2, R.x - L.x, bandThick)
    if (!active || !vis || !vis.valid) return

    function seg(x0: number, x1: number, color: string, hatch: boolean) {
      const a = toScreen(view, x0, 0)
      const c = toScreen(view, x1, 0)
      ctx.strokeStyle = color
      ctx.lineWidth = bandThick - 1
      ctx.lineCap = 'butt'
      ctx.beginPath()
      ctx.moveTo(a.x, yMid)
      ctx.lineTo(c.x, yMid)
      ctx.stroke()
      if (hatch) {
        ctx.save()
        ctx.beginPath()
        ctx.rect(
          Math.min(a.x, c.x),
          yMid - bandThick / 2,
          Math.abs(c.x - a.x),
          bandThick,
        )
        ctx.clip()
        ctx.strokeStyle = 'rgba(80, 20, 0, 0.45)'
        ctx.lineWidth = 1.5
        const step = 6
        const minX = Math.min(a.x, c.x) - bandThick
        const maxX = Math.max(a.x, c.x) + bandThick
        for (let x = minX; x < maxX; x += step) {
          ctx.beginPath()
          ctx.moveTo(x, yMid - bandThick)
          ctx.lineTo(x + bandThick, yMid + bandThick)
          ctx.stroke()
        }
        ctx.restore()
      }
    }

    for (const s of vis.blocked) seg(s.a, s.b, 'rgba(228, 87, 46, 0.92)', true)
    for (const s of vis.open) seg(s.a, s.b, 'rgba(90, 255, 90, 0.95)', false)
  }

  paintBand(ballVis, yBall, bandH, true)
  paintBand(attVis, yAtt, bandH, !!(attVis && attVis.valid))

  const labelX = L.x - Math.max(6, view.scale * 0.35)
  ctx.save()
  ctx.font = `800 ${Math.max(9, view.scale * 0.7)}px "Source Sans 3", sans-serif`
  ctx.textAlign = 'right'
  ctx.textBaseline = 'middle'
  ctx.lineWidth = 3
  ctx.strokeStyle = 'rgba(255,255,255,0.85)'
  ctx.fillStyle = '#1f5c2a'
  ctx.strokeText('Míč', labelX, yBall)
  ctx.fillText('Míč', labelX, yBall)
  ctx.fillStyle = attVis && attVis.valid ? '#9a2a10' : 'rgba(80,80,80,0.45)'
  ctx.strokeText('Útočník', labelX, yAtt)
  ctx.fillText('Útočník', labelX, yAtt)
  ctx.restore()
}

function drawAttackerOpenLabel(
  ctx: CanvasRenderingContext2D,
  view: ViewTransform,
  vis: Visibility,
  emphasize: boolean,
  r: number,
) {
  if (!vis.valid || !vis.shooter) return
  const p = toScreen(view, vis.shooter.x, vis.shooter.y)
  const rr = r * view.scale
  const text = `${vis.openPct.toFixed(0)}%`
  const fontPx = emphasize
    ? Math.max(12, view.scale * 1.05)
    : Math.max(10, view.scale * 0.85)
  ctx.font = `800 ${fontPx}px "Source Sans 3", sans-serif`
  ctx.textAlign = 'center'
  ctx.textBaseline = 'top'
  const ty = p.y + rr + 3
  ctx.lineWidth = 3
  ctx.strokeStyle = 'rgba(255,255,255,0.85)'
  ctx.strokeText(text, p.x, ty)
  ctx.fillStyle = emphasize ? '#9a2a10' : 'rgba(120, 40, 20, 0.75)'
  ctx.fillText(text, p.x, ty)
}

const COLORS: Record<ObjectKey, { fill: string; stroke: string }> = {
  ball: { fill: '#ffffff', stroke: '#222222' },
  gk: { fill: '#d4f542', stroke: '#5f7d12' },
  def1: { fill: '#3b82f6', stroke: '#1e3a8a' },
  def2: { fill: '#3b82f6', stroke: '#1e3a8a' },
  def3: { fill: '#3b82f6', stroke: '#1e3a8a' },
  def4: { fill: '#3b82f6', stroke: '#1e3a8a' },
  att1: { fill: '#ef4444', stroke: '#7f1d1d' },
  att2: { fill: '#ef4444', stroke: '#7f1d1d' },
  att3: { fill: '#ef4444', stroke: '#7f1d1d' },
}

function entityRadius(key: ObjectKey): number {
  return PLAYER_RADIUS_M[kindOf(key)]
}

function drawEntity(
  ctx: CanvasRenderingContext2D,
  view: ViewTransform,
  key: ObjectKey,
  pose: Point,
  selected: boolean,
) {
  const p = toScreen(view, pose.x, pose.y)
  const kind = kindOf(key)
  const rr = entityRadius(key) * view.scale
  const color = COLORS[key]

  ctx.beginPath()
  ctx.fillStyle = 'rgba(0,0,0,0.18)'
  ctx.ellipse(p.x + 2, p.y + rr * 0.55, rr * 0.85, rr * 0.35, 0, 0, Math.PI * 2)
  ctx.fill()

  if (selected) {
    ctx.beginPath()
    ctx.arc(p.x, p.y, rr + Math.max(5, view.scale * 0.35), 0, Math.PI * 2)
    ctx.strokeStyle =
      kind === 'att' ? 'rgba(255, 90, 40, 0.95)' : 'rgba(255, 220, 60, 0.95)'
    ctx.lineWidth = Math.max(3, view.scale * 0.18)
    ctx.stroke()
  }

  ctx.beginPath()
  ctx.fillStyle = color.fill
  ctx.strokeStyle = color.stroke
  ctx.lineWidth = Math.max(2, view.scale * 0.1)
  ctx.arc(p.x, p.y, rr, 0, Math.PI * 2)
  ctx.fill()
  ctx.stroke()

  if (kind === 'ball') {
    ctx.strokeStyle = 'rgba(0,0,0,0.35)'
    ctx.lineWidth = 1.2
    ctx.beginPath()
    ctx.arc(p.x, p.y, rr * 0.55, 0.2, Math.PI * 1.1)
    ctx.stroke()
  }

  const label = KIND_LABELS[kind]
  ctx.font = `700 ${Math.max(11, view.scale * 0.95)}px "Source Sans 3", sans-serif`
  ctx.textAlign = 'center'
  ctx.textBaseline = 'bottom'
  const ty = p.y - rr - (selected ? 10 : 4)
  ctx.lineWidth = 3
  ctx.strokeStyle = 'rgba(20,40,20,0.35)'
  ctx.strokeText(label, p.x, ty)
  ctx.fillStyle = '#143018'
  ctx.fillText(label, p.x, ty)
}

function posesToEntityList(poses: PoseMap): Entity[] {
  const out: Entity[] = []
  for (const id of OBJECT_KEYS) {
    const p = poses[id]
    if (!p) continue
    const kind = kindOf(id)
    out.push({ id, kind, x: p.x, y: p.y, r: PLAYER_RADIUS_M[kind] })
  }
  return out
}

export function computeSceneVisibility(entities: Entity[]): {
  ballVis: Visibility
  attVisList: Array<Visibility & { id: ObjectKey }>
} {
  const blockers = entities
    .filter((e) => e.kind === 'gk' || e.kind === 'def')
    .map((e) => ({ id: e.id, x: e.x, y: e.y, r: e.r }))

  const ball = entities.find((e) => e.kind === 'ball')
  const ballVis = computeVisibilityFrom(
    ball ? { id: ball.id, x: ball.x, y: ball.y } : null,
    blockers,
  )

  const attVisList = entities
    .filter((e) => e.kind === 'att')
    .map((att) => ({
      id: att.id,
      ...computeVisibilityFrom({ id: att.id, x: att.x, y: att.y }, blockers),
    }))

  return { ballVis, attVisList }
}

/**
 * Nearest entity within a generous finger/mouse hit radius.
 * Near-ties broken by kind bias (ball > gk > def > att).
 */
export function pickEntity(
  view: ViewTransform,
  entities: Entity[],
  sx: number,
  sy: number,
): Entity | null {
  const kindBias = { ball: 3, gk: 2, def: 1, att: 0 } as const
  let best: Entity | null = null
  let bestScore = -Infinity
  for (const e of entities) {
    const p = toScreen(view, e.x, e.y)
    const hitR = Math.max(e.r * view.scale * 1.35, 28)
    const d = Math.hypot(sx - p.x, sy - p.y)
    if (d <= hitR) {
      const score = -d + kindBias[e.kind] * 0.5
      if (score > bestScore) {
        bestScore = score
        best = e
      }
    }
  }
  return best
}

export function drawScene(
  ctx: CanvasRenderingContext2D,
  view: ViewTransform,
  poses: PoseMap,
  options: SceneOptions = {},
) {
  ctx.clearRect(0, 0, view.width, view.height)
  drawGrass(ctx, view)
  drawMarkings(ctx, view)

  const entities = options.entities ?? posesToEntityList(poses)
  const selectedId = options.selectedId ?? null
  const { ballVis, attVisList } = computeSceneVisibility(entities)

  const selAtt =
    selectedId && kindOf(selectedId) === 'att'
      ? entities.find((e) => e.id === selectedId)
      : null
  const selVis = selAtt
    ? attVisList.find((v) => v.id === selAtt.id) ?? null
    : null

  for (const av of attVisList) {
    const isSel = !!(selAtt && av.id === selAtt.id)
    drawConeAndBlocks(ctx, view, av, {
      cone: 'attacker',
      emphasize: isSel,
      blockedRays: isSel,
    })
  }

  drawConeAndBlocks(ctx, view, ballVis, {
    cone: selAtt ? 'ballSoft' : 'ball',
    emphasize: false,
    blockedRays: !selAtt,
  })

  drawDualGoalStrip(ctx, view, ballVis, selVis)

  const order: ObjectKey[] = [
    'att1',
    'att2',
    'att3',
    'def1',
    'def2',
    'def3',
    'def4',
    'gk',
    'ball',
  ]
  for (const key of order) {
    const pose = poses[key]
    if (!pose) continue
    drawEntity(ctx, view, key, pose, selectedId === key)
  }

  for (const av of attVisList) {
    const emph = !!(selAtt && av.id === selAtt.id)
    const ent = entities.find((e) => e.id === av.id)
    drawAttackerOpenLabel(ctx, view, av, emph, ent?.r ?? PLAYER_RADIUS_M.att)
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

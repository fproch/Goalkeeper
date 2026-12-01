import {
  BLOCKER_RADIUS,
  GOAL_WIDTH,
  LEFT_POST_X,
  RIGHT_POST_X,
} from './constants'

export type Point = { x: number; y: number }
export type Interval = { a: number; b: number }

export type Visibility = {
  valid: boolean
  shooter: Point | null
  open: Interval[]
  blocked: Interval[]
  openLen: number
  openPct: number
  openAngleDeg: number
  fullAngleDeg: number
}

/**
 * Shadow of a circular blocker onto the goal line, seen from the ball.
 * Returns [leftX, rightX] on y=0, or null if blocker does not occlude the goal.
 */
export function blockerShadow(
  ball: Point,
  blocker: Point,
  radius = BLOCKER_RADIUS,
): Interval | null {
  if (blocker.y >= ball.y - 0.05) return null
  if (ball.y <= 0.2) return null

  const dx = blocker.x - ball.x
  const dy = blocker.y - ball.y
  const dist = Math.hypot(dx, dy)
  if (dist <= radius + 0.05) {
    return { a: LEFT_POST_X, b: RIGHT_POST_X }
  }

  const ang = Math.atan2(dy, dx)
  const half = Math.asin(Math.min(1, radius / dist))
  const leftDir = ang - half
  const rightDir = ang + half

  const leftHit = projectDirToGoal(ball, leftDir)
  const rightHit = projectDirToGoal(ball, rightDir)
  if (leftHit === null || rightHit === null) return null

  const a = Math.min(leftHit, rightHit)
  const b = Math.max(leftHit, rightHit)
  const clipped = intersectInterval(
    { a, b },
    { a: LEFT_POST_X - 2, b: RIGHT_POST_X + 2 },
  )
  if (!clipped) return null
  return clipped
}

function projectDirToGoal(ball: Point, angle: number): number | null {
  const dirY = Math.sin(angle)
  if (dirY >= -1e-6) return null
  const u = -ball.y / dirY
  if (u <= 0) return null
  return ball.x + Math.cos(angle) * u
}

function intersectInterval(p: Interval, q: Interval): Interval | null {
  const a = Math.max(p.a, q.a)
  const b = Math.min(p.b, q.b)
  if (b <= a) return null
  return { a, b }
}

/** Merge overlapping intervals. */
export function mergeIntervals(list: Interval[]): Interval[] {
  if (list.length === 0) return []
  const sorted = [...list].sort((u, v) => u.a - v.a)
  const out: Interval[] = [{ ...sorted[0] }]
  for (let i = 1; i < sorted.length; i++) {
    const cur = sorted[i]
    const last = out[out.length - 1]
    if (cur.a <= last.b + 1e-6) {
      last.b = Math.max(last.b, cur.b)
    } else {
      out.push({ ...cur })
    }
  }
  return out
}

/** Subtract blocked intervals from the open goal mouth. */
export function freeGoalSegments(blocked: Interval[]): Interval[] {
  const goal: Interval = { a: LEFT_POST_X, b: RIGHT_POST_X }
  const merged = mergeIntervals(
    blocked
      .map((b) => intersectInterval(b, goal))
      .filter((x): x is Interval => !!x),
  )

  const free: Interval[] = []
  let cursor = goal.a
  for (const b of merged) {
    if (b.a > cursor + 0.02) free.push({ a: cursor, b: b.a })
    cursor = Math.max(cursor, b.b)
  }
  if (cursor < goal.b - 0.02) free.push({ a: cursor, b: goal.b })
  return free
}

export function computeAngleCones(
  ball: Point,
  blockers: Point[],
): { free: Interval[]; blocked: Interval[]; full: Interval } {
  const shadows = blockers
    .map((b) => blockerShadow(ball, b))
    .filter((x): x is Interval => !!x)
  const blocked = mergeIntervals(
    shadows
      .map((s) => intersectInterval(s, { a: LEFT_POST_X, b: RIGHT_POST_X }))
      .filter((x): x is Interval => !!x),
  )
  return {
    free: freeGoalSegments(blocked),
    blocked,
    full: { a: LEFT_POST_X, b: RIGHT_POST_X },
  }
}

/** Fraction of goal mouth still open (0–1). */
export function openGoalRatio(free: Interval[]): number {
  const open = free.reduce((s, i) => s + (i.b - i.a), 0)
  return open / (RIGHT_POST_X - LEFT_POST_X)
}

export function fullAnglePosts(): { left: Point; right: Point } {
  return {
    left: { x: LEFT_POST_X, y: 0 },
    right: { x: RIGHT_POST_X, y: 0 },
  }
}

export function goalPoint(x: number): Point {
  return { x, y: 0 }
}

/**
 * Project a blocking circle onto the goal-line interval from a shooter's POV.
 * Ported from the refined single-file trainer (uses atan2(dx, −dy) framing).
 */
export function projectBlockerToGoal(
  shooter: Point,
  cx: number,
  cy: number,
  r: number,
): Interval | null {
  const bx = shooter.x
  const by = shooter.y
  if (by <= 0.05) return null

  const dx = cx - bx
  const dy = cy - by
  const dist = Math.hypot(dx, dy)

  if (dist <= r + 1e-6) {
    if (cy < by) return { a: LEFT_POST_X, b: RIGHT_POST_X }
    return null
  }

  const sinA = r / dist
  if (sinA >= 1) {
    if (cy < by) return { a: LEFT_POST_X, b: RIGHT_POST_X }
    return null
  }

  const ang = Math.atan2(dx, -dy)
  const half = Math.asin(sinA)

  function rayHit(a: number): number | null {
    const dirX = Math.sin(a)
    const dirY = -Math.cos(a)
    if (Math.abs(dirY) < 1e-9) return null
    const t = (0 - by) / dirY
    if (t <= 0) return null
    return bx + t * dirX
  }

  let x1 = rayHit(ang - half)
  let x2 = rayHit(ang + half)

  if (Math.abs(cy) <= r) {
    const span = Math.sqrt(Math.max(0, r * r - cy * cy))
    const gx0 = cx - span
    const gx1 = cx + span
    if (x1 == null && x2 == null) {
      x1 = gx0
      x2 = gx1
    } else {
      if (x1 == null) x1 = gx0
      if (x2 == null) x2 = gx1
      x1 = Math.min(x1, gx0)
      x2 = Math.max(x2, gx1)
    }
  }

  if (x1 == null || x2 == null) return null
  let lo = Math.min(x1, x2)
  let hi = Math.max(x1, x2)
  lo = Math.max(lo, LEFT_POST_X)
  hi = Math.min(hi, RIGHT_POST_X)
  if (hi - lo < 1e-4) return null
  return { a: lo, b: hi }
}

export type Blocker = Point & { id?: string; r?: number }

/** Visibility of the goal from any shooter (ball or attacker). */
export function computeVisibilityFrom(
  shooter: (Point & { id?: string }) | null | undefined,
  blockers: Blocker[],
): Visibility {
  if (!shooter || shooter.y <= 0.08) {
    return {
      valid: false,
      shooter: shooter || null,
      open: [],
      blocked: [],
      openLen: 0,
      openPct: 0,
      openAngleDeg: 0,
      fullAngleDeg: 0,
    }
  }

  const raw: Interval[] = []
  for (const b of blockers) {
    if (shooter.id && b.id && shooter.id === b.id) continue
    const seg = projectBlockerToGoal(
      shooter,
      b.x,
      b.y,
      b.r ?? BLOCKER_RADIUS,
    )
    if (seg) raw.push(seg)
  }
  const blocked = mergeIntervals(raw)
  const open = freeGoalSegments(blocked)
  const openLen = open.reduce((s, i) => s + (i.b - i.a), 0)
  const openPct = (openLen / GOAL_WIDTH) * 100

  let openAngle = 0
  for (const seg of open) {
    const angL = Math.atan2(seg.a - shooter.x, shooter.y)
    const angR = Math.atan2(seg.b - shooter.x, shooter.y)
    openAngle += Math.abs(angR - angL)
  }
  const fullL = Math.atan2(LEFT_POST_X - shooter.x, shooter.y)
  const fullR = Math.atan2(RIGHT_POST_X - shooter.x, shooter.y)
  const fullAngle = Math.abs(fullR - fullL)

  return {
    valid: true,
    shooter,
    open,
    blocked,
    openLen,
    openPct,
    openAngleDeg: openAngle * (180 / Math.PI),
    fullAngleDeg: fullAngle * (180 / Math.PI),
  }
}

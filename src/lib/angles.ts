import {
  BLOCKER_RADIUS,
  LEFT_POST_X,
  RIGHT_POST_X,
} from './constants'

export type Point = { x: number; y: number }
export type Interval = { a: number; b: number }

/**
 * Shadow of a circular blocker onto the goal line, seen from the ball.
 * Returns [leftX, rightX] on y=0, or null if blocker does not occlude the goal.
 */
export function blockerShadow(
  ball: Point,
  blocker: Point,
  radius = BLOCKER_RADIUS,
): Interval | null {
  // Only blockers between the ball and the goal line can occlude.
  if (blocker.y >= ball.y - 0.05) return null
  if (ball.y <= 0.2) return null

  const dx = blocker.x - ball.x
  const dy = blocker.y - ball.y
  const dist = Math.hypot(dx, dy)
  if (dist <= radius + 0.05) {
    // Ball essentially inside blocker — whole goal shadowed from this view.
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
  // Clip to a generous band around the posts; empty after clip → no effect on goal.
  const clipped = intersectInterval(
    { a, b },
    { a: LEFT_POST_X - 2, b: RIGHT_POST_X + 2 },
  )
  if (!clipped) return null
  return clipped
}

function projectDirToGoal(ball: Point, angle: number): number | null {
  const dirY = Math.sin(angle)
  if (dirY >= -1e-6) return null // not pointing toward goal (y decreases)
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

/** Helper for debugging / UI: project ball→post rays (always full angle). */
export function fullAnglePosts(): { left: Point; right: Point } {
  return {
    left: { x: LEFT_POST_X, y: 0 },
    right: { x: RIGHT_POST_X, y: 0 },
  }
}

export function goalPoint(x: number): Point {
  return { x, y: 0 }
}

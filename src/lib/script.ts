import {
  EDGE_MARGIN,
  OBJECT_KEYS,
  PITCH_DEPTH,
  PITCH_WIDTH,
  type ObjectKey,
} from './constants'

export type Keyframe = { t: number; x: number; y: number }

export type ScriptObjects = Partial<Record<ObjectKey, Keyframe[]>>

export type TrainingScript = {
  name?: string
  duration: number
  objects: ScriptObjects
}

export type ParseResult =
  | { ok: true; script: TrainingScript }
  | { ok: false; error: string }

function isObjectKey(key: string): key is ObjectKey {
  return (OBJECT_KEYS as readonly string[]).includes(key)
}

function clampCoord(x: number, y: number): { x: number; y: number } {
  return {
    x: Math.min(PITCH_WIDTH - EDGE_MARGIN, Math.max(EDGE_MARGIN, x)),
    y: Math.min(PITCH_DEPTH - EDGE_MARGIN, Math.max(0, y)),
  }
}

function normalizeKeyframes(raw: unknown): Keyframe[] | null {
  if (!Array.isArray(raw) || raw.length === 0) return null
  const frames: Keyframe[] = []
  for (const item of raw) {
    if (!item || typeof item !== 'object') return null
    const rec = item as Record<string, unknown>
    const t = Number(rec.t)
    const x = Number(rec.x)
    const y = Number(rec.y)
    if (![t, x, y].every((n) => Number.isFinite(n))) return null
    const clamped = clampCoord(x, y)
    frames.push({
      t: Math.round(t * 100) / 100,
      x: Math.round(clamped.x * 100) / 100,
      y: Math.round(clamped.y * 100) / 100,
    })
  }
  frames.sort((a, b) => a.t - b.t)
  for (let i = 1; i < frames.length; i++) {
    if (frames[i].t < frames[i - 1].t) return null
  }
  return frames
}

/** Parse script text the same way the app Load paste path expects. */
export function parseScriptText(text: string): ParseResult {
  const trimmed = text.trim()
  if (!trimmed) return { ok: false, error: 'Vlož JSON skript.' }

  let data: unknown
  try {
    data = JSON.parse(trimmed)
  } catch {
    return { ok: false, error: 'Neplatný JSON — zkontroluj závorky a čárky.' }
  }

  if (!data || typeof data !== 'object' || Array.isArray(data)) {
    return { ok: false, error: 'Skript musí být objekt s polem objects.' }
  }

  const root = data as Record<string, unknown>
  if (!root.objects || typeof root.objects !== 'object' || Array.isArray(root.objects)) {
    return { ok: false, error: 'Chybí povinné pole objects.' }
  }

  const objects: ScriptObjects = {}
  let maxT = 0
  for (const [key, value] of Object.entries(root.objects as Record<string, unknown>)) {
    if (!isObjectKey(key)) {
      return {
        ok: false,
        error: `Neznámý klíč „${key}“. Povoleno: ball, gk, def1–def4, att1–att3.`,
      }
    }
    const frames = normalizeKeyframes(value)
    if (!frames) {
      return {
        ok: false,
        error: `Klíč „${key}“ potřebuje pole keyframů {t,x,y}.`,
      }
    }
    objects[key] = frames
    maxT = Math.max(maxT, frames[frames.length - 1]?.t ?? 0)
  }

  if (!objects.ball) {
    return { ok: false, error: 'Skript musí obsahovat míč (ball).' }
  }
  if (!objects.gk) {
    return { ok: false, error: 'Skript musí obsahovat brankáře (gk).' }
  }

  let duration =
    root.duration === undefined || root.duration === null
      ? maxT
      : Number(root.duration)

  if (!Number.isFinite(duration) || duration < 0) {
    return { ok: false, error: 'duration musí být nezáporné číslo.' }
  }
  if (duration === 0) duration = Math.max(maxT, 1)
  if (maxT > duration) duration = maxT

  const name =
    typeof root.name === 'string' && root.name.trim()
      ? root.name.trim()
      : undefined

  return {
    ok: true,
    script: { name, duration, objects },
  }
}

function smoothstep(u: number): number {
  const t = Math.min(1, Math.max(0, u))
  return t * t * (3 - 2 * t)
}

/** Interpolate a track at time t (smoothstep between sparse keyframes). */
export function sampleTrack(frames: Keyframe[] | undefined, t: number): {
  x: number
  y: number
} | null {
  if (!frames || frames.length === 0) return null
  if (t <= frames[0].t) return { x: frames[0].x, y: frames[0].y }
  const last = frames[frames.length - 1]
  if (t >= last.t) return { x: last.x, y: last.y }

  let i = 0
  while (i < frames.length - 1 && frames[i + 1].t < t) i++
  const a = frames[i]
  const b = frames[i + 1]
  const span = b.t - a.t || 1
  const u = smoothstep((t - a.t) / span)
  return {
    x: a.x + (b.x - a.x) * u,
    y: a.y + (b.y - a.y) * u,
  }
}

export type PoseMap = Partial<Record<ObjectKey, { x: number; y: number }>>

export function sampleScript(script: TrainingScript, t: number): PoseMap {
  const poses: PoseMap = {}
  for (const key of OBJECT_KEYS) {
    const pose = sampleTrack(script.objects[key], t)
    if (pose) poses[key] = pose
  }
  return poses
}

export function scriptToPrettyJson(script: TrainingScript): string {
  return JSON.stringify(script, null, 2)
}

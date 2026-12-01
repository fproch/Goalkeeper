import {
  GOAL_CENTER_X,
  OBJECT_KEYS,
  PLAYER_RADIUS_M,
  type ObjectKey,
  type EntityKind,
} from './constants'
import type { PoseMap } from './script'

export type Entity = {
  id: ObjectKey
  kind: EntityKind
  x: number
  y: number
  r: number
}

export const DEF_KEYS = ['def1', 'def2', 'def3', 'def4'] as const
export const ATT_KEYS = ['att1', 'att2', 'att3'] as const

export function kindOf(id: ObjectKey): EntityKind {
  if (id === 'ball') return 'ball'
  if (id === 'gk') return 'gk'
  if (id.startsWith('att')) return 'att'
  return 'def'
}

export function makeEntity(id: ObjectKey, x: number, y: number): Entity {
  const kind = kindOf(id)
  return { id, kind, x, y, r: PLAYER_RADIUS_M[kind] }
}

export function defaultEntities(): Entity[] {
  const gx = GOAL_CENTER_X
  return [
    makeEntity('ball', gx - 4, 26),
    makeEntity('gk', gx, 2.2),
    makeEntity('def1', gx - 8, 14),
    makeEntity('def2', gx + 6, 16),
    makeEntity('att1', gx - 10, 30),
    makeEntity('att2', gx + 3, 28),
  ]
}

export function clearEntities(): Entity[] {
  const gx = GOAL_CENTER_X
  return [makeEntity('ball', gx, 24), makeEntity('gk', gx, 2.2)]
}

export function entitiesToPoses(entities: Entity[]): PoseMap {
  const poses: PoseMap = {}
  for (const e of entities) poses[e.id] = { x: e.x, y: e.y }
  return poses
}

export function posesToEntities(poses: PoseMap): Entity[] {
  const out: Entity[] = []
  for (const id of OBJECT_KEYS) {
    const p = poses[id]
    if (!p) continue
    out.push(makeEntity(id, p.x, p.y))
  }
  return out
}

export function countKind(entities: Entity[], kind: EntityKind): number {
  return entities.filter((e) => e.kind === kind).length
}

export function nextFreeKey(
  entities: Entity[],
  keys: readonly ObjectKey[],
): ObjectKey | null {
  const have = new Set(entities.map((e) => e.id))
  for (const k of keys) {
    if (!have.has(k)) return k
  }
  return null
}

export function clampEntity(e: Entity, pitchW: number, pitchD: number): Entity {
  const pad = e.r
  return {
    ...e,
    x: Math.max(pad, Math.min(pitchW - pad, e.x)),
    y: Math.max(pad * 0.2, Math.min(pitchD - pad, e.y)),
  }
}

export function applyPoses(
  entities: Entity[],
  poses: PoseMap,
  pitchW = 68,
  pitchD = 35,
): Entity[] {
  return entities.map((e) => {
    const p = poses[e.id]
    if (!p) return e
    return clampEntity({ ...e, x: p.x, y: p.y }, pitchW, pitchD)
  })
}

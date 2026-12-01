/** Visible frame near the goal: 68 × 35 m (FIFA pitch slice). */
export const PITCH_WIDTH = 68
export const PITCH_DEPTH = 35

export const GOAL_WIDTH = 7.32
export const GOAL_CENTER_X = 34
export const LEFT_POST_X = (PITCH_WIDTH - GOAL_WIDTH) / 2 // ≈ 30.34
export const RIGHT_POST_X = LEFT_POST_X + GOAL_WIDTH // ≈ 37.66

export const GOAL_AREA_WIDTH = 18.32
export const GOAL_AREA_DEPTH = 5.5
export const PENALTY_AREA_WIDTH = 40.32
export const PENALTY_AREA_DEPTH = 16.5
export const PENALTY_SPOT = { x: GOAL_CENTER_X, y: 11 } as const
export const PENALTY_ARC_R = 9.15

/** Soft clamp margin ≈ figure radius so sprites stay on pitch. */
export const EDGE_MARGIN = 1
export const PLAYER_RADIUS = 0.85
export const BALL_RADIUS = 0.28
export const BLOCKER_RADIUS = 0.7

export const OBJECT_KEYS = [
  'ball',
  'gk',
  'def1',
  'def2',
  'def3',
  'def4',
  'att1',
  'att2',
  'att3',
] as const

export type ObjectKey = (typeof OBJECT_KEYS)[number]

export const ROLE_LABELS: Record<ObjectKey, string> = {
  ball: 'Míč',
  gk: 'Brankář',
  def1: 'Obránce 1',
  def2: 'Obránce 2',
  def3: 'Obránce 3',
  def4: 'Obránce 4',
  att1: 'Útočník 1',
  att2: 'Útočník 2',
  att3: 'Útočník 3',
}

import type { TrainingScript } from './script'

/** Demo 1 — náběh zleva + přihrávka před vápno (worked example). */
export const DEMO_1: TrainingScript = {
  name: 'Náběh zleva — přihrávka před vápno',
  duration: 5,
  objects: {
    ball: [
      { t: 0, x: 18, y: 20 },
      { t: 2.5, x: 26, y: 14 },
      { t: 5, x: 32, y: 9 },
    ],
    gk: [
      { t: 0, x: 34, y: 2.4 },
      { t: 2.5, x: 32, y: 3.2 },
      { t: 5, x: 31, y: 4 },
    ],
    def1: [
      { t: 0, x: 30, y: 12 },
      { t: 5, x: 31, y: 10 },
    ],
    def2: [
      { t: 0, x: 40, y: 13 },
      { t: 5, x: 37, y: 12 },
    ],
    att1: [
      { t: 0, x: 16, y: 22 },
      { t: 5, x: 24, y: 15 },
    ],
    att2: [
      { t: 0, x: 36, y: 18 },
      { t: 5, x: 34, y: 11 },
    ],
  },
}

/** Demo 2 — křížná přihrávka zprava a dorážka u malého vápna. */
export const DEMO_2: TrainingScript = {
  name: 'Kříž zprava — dorážka u malého vápna',
  duration: 6,
  objects: {
    ball: [
      { t: 0, x: 58, y: 22 },
      { t: 2.2, x: 48, y: 16 },
      { t: 3.4, x: 36, y: 8 },
      { t: 6, x: 33, y: 3.5 },
    ],
    gk: [
      { t: 0, x: 34, y: 2.2 },
      { t: 2.2, x: 36, y: 2.8 },
      { t: 3.4, x: 34.5, y: 3.5 },
      { t: 6, x: 33.5, y: 2.8 },
    ],
    def1: [
      { t: 0, x: 42, y: 14 },
      { t: 3.4, x: 36, y: 10 },
      { t: 6, x: 34, y: 8 },
    ],
    def2: [
      { t: 0, x: 30, y: 11 },
      { t: 6, x: 29, y: 9 },
    ],
    def3: [
      { t: 0, x: 38, y: 18 },
      { t: 6, x: 39, y: 14 },
    ],
    att1: [
      { t: 0, x: 56, y: 24 },
      { t: 2.2, x: 50, y: 18 },
      { t: 6, x: 46, y: 14 },
    ],
    att2: [
      { t: 0, x: 32, y: 16 },
      { t: 3.4, x: 34, y: 10 },
      { t: 6, x: 33, y: 6 },
    ],
    att3: [
      { t: 0, x: 26, y: 28 },
      { t: 6, x: 28, y: 20 },
    ],
  },
}

export const DEMOS = [
  { id: 'demo1' as const, label: 'Demo 1', script: DEMO_1 },
  { id: 'demo2' as const, label: 'Demo 2', script: DEMO_2 },
]

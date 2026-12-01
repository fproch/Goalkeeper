import { useEffect, useMemo, useRef, useState } from 'react'
import { PitchCanvas } from './components/PitchCanvas'
import { computeSceneVisibility } from './lib/drawPitch'
import {
  GOAL_CENTER_X,
  LIMITS,
  PITCH_DEPTH,
  PITCH_WIDTH,
  type ObjectKey,
} from './lib/constants'
import { DEMOS, DEMO_1 } from './lib/demos'
import {
  ATT_KEYS,
  DEF_KEYS,
  applyPoses,
  clearEntities,
  clampEntity,
  countKind,
  defaultEntities,
  makeEntity,
  nextFreeKey,
  posesToEntities,
  type Entity,
} from './lib/entities'
import {
  parseScriptText,
  sampleScript,
  scriptToPrettyJson,
  type TrainingScript,
} from './lib/script'

function snapshotScript(entities: Entity[]): TrainingScript {
  const objects: TrainingScript['objects'] = {}
  for (const e of entities) {
    objects[e.id] = [
      {
        t: 0,
        x: Math.round(e.x * 100) / 100,
        y: Math.round(e.y * 100) / 100,
      },
    ]
  }
  return { name: 'snapshot', duration: 1, objects }
}

function mergeEntitiesForScript(
  prev: Entity[],
  script: TrainingScript,
): Entity[] {
  const needed = Object.keys(script.objects) as ObjectKey[]
  const byId = new Map(prev.map((e) => [e.id, e]))
  const out: Entity[] = []
  for (const id of needed) {
    const existing = byId.get(id)
    if (existing) {
      out.push(existing)
      continue
    }
    const frames = script.objects[id]
    const x = frames?.[0]?.x ?? GOAL_CENTER_X
    const y = frames?.[0]?.y ?? 20
    out.push(makeEntity(id, x, y))
  }
  return out
}

function applyScriptTime(
  script: TrainingScript,
  t: number,
  prev: Entity[],
): Entity[] {
  const poses = sampleScript(script, t)
  return applyPoses(mergeEntitiesForScript(prev, script), poses)
}

export default function App() {
  const [entities, setEntities] = useState<Entity[]>(() => defaultEntities())
  const [selectedId, setSelectedId] = useState<ObjectKey | null>(null)
  const [script, setScript] = useState<TrainingScript>(DEMO_1)
  const [draft, setDraft] = useState(() => scriptToPrettyJson(DEMO_1))
  const [parseError, setParseError] = useState<string | null>(null)
  const [playing, setPlaying] = useState(false)
  const [time, setTime] = useState(0)
  const fileRef = useRef<HTMLInputElement>(null)
  const lastTs = useRef<number | null>(null)

  const defCount = countKind(entities, 'def')
  const attCount = countKind(entities, 'att')

  useEffect(() => {
    if (!playing) {
      lastTs.current = null
      return
    }
    let raf = 0
    const tick = (ts: number) => {
      if (lastTs.current == null) lastTs.current = ts
      const dt = Math.min(0.05, (ts - lastTs.current) / 1000)
      lastTs.current = ts
      setTime((prev) => {
        const next = prev + dt
        if (next >= script.duration) {
          setPlaying(false)
          const end = script.duration
          setEntities((ents) => applyScriptTime(script, end, ents))
          return end
        }
        setEntities((ents) => applyScriptTime(script, next, ents))
        return next
      })
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [playing, script])

  const { ballVis, selAttVis } = useMemo(() => {
    const { ballVis: bv, attVisList } = computeSceneVisibility(entities)
    const sel =
      selectedId && selectedId.startsWith('att')
        ? (attVisList.find((v) => v.id === selectedId) ?? null)
        : null
    return { ballVis: bv, selAttVis: sel }
  }, [entities, selectedId])

  function stopPlayback(resetT = false) {
    setPlaying(false)
    // Keep free-drag layout; only rewind the scrubber clock.
    if (resetT) setTime(0)
  }

  function loadScript(next: TrainingScript, syncDraft = true) {
    setScript(next)
    setTime(0)
    setPlaying(false)
    setParseError(null)
    setSelectedId(null)
    const poses = sampleScript(next, 0)
    setEntities(posesToEntities(poses))
    if (syncDraft) setDraft(scriptToPrettyJson(next))
  }

  function handleLoadPaste() {
    const result = parseScriptText(draft)
    if (!result.ok) {
      setParseError(result.error)
      return
    }
    loadScript(result.script, true)
  }

  async function handleFile(file: File | undefined) {
    if (!file) return
    try {
      const text = await file.text()
      const result = parseScriptText(text)
      if (!result.ok) {
        setParseError(result.error)
        return
      }
      loadScript(result.script, true)
    } catch {
      setParseError('Soubor se nepodařilo načíst.')
    }
  }

  function handleMove(id: ObjectKey, x: number, y: number) {
    setEntities((prev) =>
      prev.map((e) =>
        e.id === id
          ? clampEntity({ ...e, x, y }, PITCH_WIDTH, PITCH_DEPTH)
          : e,
      ),
    )
  }

  function handleAddDef() {
    if (defCount >= LIMITS.def.max) return
    const id = nextFreeKey(entities, DEF_KEYS)
    if (!id) return
    const n = Number(id.replace(/\D/g, '')) || defCount + 1
    const e = clampEntity(
      makeEntity(id, GOAL_CENTER_X + (n % 3) * 3 - 3, 12 + (n % 2) * 2),
      PITCH_WIDTH,
      PITCH_DEPTH,
    )
    setEntities((prev) => [...prev, e])
  }

  function handleAddAtt() {
    if (attCount >= LIMITS.att.max) return
    const id = nextFreeKey(entities, ATT_KEYS)
    if (!id) return
    const n = Number(id.replace(/\D/g, '')) || attCount + 1
    const e = clampEntity(
      makeEntity(id, GOAL_CENTER_X - 5 + n * 2, 28),
      PITCH_WIDTH,
      PITCH_DEPTH,
    )
    setEntities((prev) => [...prev, e])
  }

  function handleReset() {
    setPlaying(false)
    setTime(0)
    setSelectedId(null)
    setEntities(defaultEntities())
  }

  function handleClear() {
    setPlaying(false)
    setTime(0)
    setSelectedId(null)
    setEntities(clearEntities())
  }

  function handleExport() {
    const snap = snapshotScript(entities)
    setDraft(scriptToPrettyJson(snap))
    setParseError(null)
  }

  function handleScrub(next: number) {
    setPlaying(false)
    setTime(next)
    setEntities((ents) => applyScriptTime(script, next, ents))
  }

  return (
    <div className="app-shell mx-auto flex h-[100dvh] max-w-[1400px] flex-col gap-2 overflow-hidden px-2.5 py-2 sm:px-3 sm:py-2.5">
      <header className="flex shrink-0 flex-wrap items-baseline justify-between gap-2">
        <div>
          <h1
            className="text-[clamp(1.15rem,2.8vw,1.65rem)] font-bold tracking-tight text-[#1f5c2a]"
            style={{ fontFamily: 'var(--font-display)' }}
          >
            Brankářský trénink
          </h1>
          <p className="mt-0.5 max-w-xl text-[clamp(0.78rem,1.6vw,0.92rem)] leading-snug text-[#3d5a40] max-[700px]:landscape:hidden">
            Posuň hráče nebo přehraj situaci a sleduj, jak se mění výhled na
            bránu.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <span className="chip">
            Míč:{' '}
            <strong>
              {ballVis.valid ? `${ballVis.openPct.toFixed(0)}%` : '—'}
            </strong>
            {ballVis.valid && (
              <span className="opacity-70">
                {' '}
                ({ballVis.openAngleDeg.toFixed(0)}°)
              </span>
            )}
          </span>
          <span className="chip">
            Útočník:{' '}
            <strong className={selAttVis?.valid ? undefined : 'opacity-45'}>
              {selAttVis?.valid ? `${selAttVis.openPct.toFixed(0)}%` : '—'}
            </strong>
            {selAttVis?.valid && (
              <span className="opacity-70">
                {' '}
                ({selAttVis.openAngleDeg.toFixed(0)}°)
              </span>
            )}
          </span>
        </div>
      </header>

      <div className="stage-wrap relative min-h-0 flex-1 overflow-hidden rounded-[18px] bg-[#348a45] shadow-[0_2px_8px_rgba(26,46,28,0.12),inset_0_0_0_3px_rgba(255,255,255,0.35)]">
        <PitchCanvas
          entities={entities}
          selectedId={selectedId}
          className="absolute inset-0 h-full w-full"
          onSelect={setSelectedId}
          onMove={handleMove}
          onInteractStart={() => {
            setPlaying(false)
          }}
        />
      </div>

      <div className="toolbar flex shrink-0 flex-col gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            className="btn soft"
            onClick={handleAddDef}
            disabled={defCount >= LIMITS.def.max}
          >
            + Obránce
          </button>
          <button
            type="button"
            className="btn soft"
            onClick={handleAddAtt}
            disabled={attCount >= LIMITS.att.max}
          >
            + Útočník
          </button>
          <button type="button" className="btn" onClick={handleReset}>
            Reset pozic
          </button>
          <button type="button" className="btn danger" onClick={handleClear}>
            Vymazat vše
          </button>
          <div className="legend flex flex-wrap gap-x-3 gap-y-1 text-xs font-bold text-[#355338]">
            <span className="legend-gk">Brankář</span>
            <span className="legend-def">Obránce</span>
            <span className="legend-att">Útočník</span>
            <span className="legend-ball">Míč</span>
          </div>
        </div>

        <details className="script-panel rounded-[14px] border-2 border-[var(--panel-border)] bg-white/55 px-2.5 py-1.5">
          <summary
            className="cursor-pointer list-none py-1.5 text-[0.98rem] font-semibold text-[#1f5c2a] [&::-webkit-details-marker]:hidden"
            style={{ fontFamily: 'var(--font-display)' }}
          >
            Přehrávání situací / Script playback
          </summary>

          <div className="mt-1 grid gap-2 md:grid-cols-[1.2fr_1fr]">
            <div className="flex flex-col gap-2">
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  className="btn"
                  onClick={() => {
                    setTime((t) => {
                      const start = t >= script.duration ? 0 : t
                      if (t >= script.duration) {
                        setEntities((ents) =>
                          applyScriptTime(script, 0, ents),
                        )
                      }
                      return start
                    })
                    setPlaying(true)
                  }}
                >
                  ▶ Play
                </button>
                <button
                  type="button"
                  className="btn"
                  onClick={() => setPlaying(false)}
                >
                  ⏸ Pause
                </button>
                <button
                  type="button"
                  className="btn"
                  onClick={() => stopPlayback(true)}
                >
                  ⏹ Stop
                </button>
                <button
                  type="button"
                  className="btn"
                  onClick={() => {
                    setPlaying(false)
                    setTime(0)
                    setEntities((ents) => applyScriptTime(script, 0, ents))
                    setPlaying(true)
                  }}
                >
                  ↺ Restart
                </button>
                {DEMOS.map((d) => (
                  <button
                    key={d.id}
                    type="button"
                    className="btn soft"
                    onClick={() => loadScript(d.script)}
                  >
                    {d.label}
                  </button>
                ))}
              </div>

              <label className="flex items-center gap-2">
                <span className="time-label min-w-[4.5rem] text-center text-sm font-extrabold tabular-nums">
                  {time.toFixed(1)} s
                </span>
                <input
                  type="range"
                  min={0}
                  max={script.duration}
                  step={0.05}
                  value={time}
                  onChange={(e) => handleScrub(Number(e.target.value))}
                  className="h-5 w-full accent-[var(--btn)]"
                  aria-label="Čas přehrávání"
                />
                <span className="time-label min-w-[4.5rem] text-center text-sm font-extrabold tabular-nums">
                  {script.duration.toFixed(1)} s
                </span>
              </label>
              <p className="text-[0.78rem] leading-snug text-[#4a6550]">
                Načti JSON skript ze souboru, vlož do textového pole, nebo spusť
                vestavěné demo.
              </p>
            </div>

            <div className="flex flex-col gap-2">
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  className="btn soft"
                  onClick={() => fileRef.current?.click()}
                >
                  Load script
                </button>
                <input
                  ref={fileRef}
                  type="file"
                  accept="application/json,.json,text/plain"
                  className="hidden"
                  onChange={(e) => {
                    void handleFile(e.target.files?.[0])
                    e.target.value = ''
                  }}
                />
                <button
                  type="button"
                  className="btn soft"
                  onClick={handleLoadPaste}
                >
                  Load paste
                </button>
                <button
                  type="button"
                  className="btn soft"
                  onClick={handleExport}
                >
                  Export pozic
                </button>
              </div>
              <textarea
                value={draft}
                onChange={(e) => {
                  setDraft(e.target.value)
                  setParseError(null)
                }}
                spellCheck={false}
                className="min-h-[88px] flex-1 resize-y rounded-[10px] border-2 border-[var(--panel-border)] bg-[#fffef8] p-2.5 font-mono text-[0.75rem] text-[var(--ink)] outline-none"
                aria-label="JSON skript"
                placeholder='{"duration":4,"objects":{"ball":[{"t":0,"x":34,"y":35}],"gk":[{"t":0,"x":34,"y":3}]}}'
              />
              {parseError && (
                <p
                  className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-[var(--danger)]"
                  role="alert"
                >
                  {parseError}
                </p>
              )}
            </div>
          </div>
        </details>
      </div>
    </div>
  )
}

import { useEffect, useMemo, useRef, useState } from 'react'
import { PitchCanvas } from './components/PitchCanvas'
import { openGoalRatio, computeAngleCones } from './lib/angles'
import { ROLE_LABELS, type ObjectKey } from './lib/constants'
import { DEMOS, DEMO_1 } from './lib/demos'
import {
  parseScriptText,
  sampleScript,
  scriptToPrettyJson,
  type TrainingScript,
} from './lib/script'

function formatTime(t: number, duration: number) {
  return `${t.toFixed(1)} / ${duration.toFixed(1)} s`
}

export default function App() {
  const [script, setScript] = useState<TrainingScript>(DEMO_1)
  const [draft, setDraft] = useState(() => scriptToPrettyJson(DEMO_1))
  const [parseError, setParseError] = useState<string | null>(null)
  const [playing, setPlaying] = useState(false)
  const [time, setTime] = useState(0)
  const fileRef = useRef<HTMLInputElement>(null)
  const lastTs = useRef<number | null>(null)

  useEffect(() => {
    if (!playing) {
      lastTs.current = null
      return
    }
    let raf = 0
    const tick = (ts: number) => {
      if (lastTs.current == null) lastTs.current = ts
      const dt = (ts - lastTs.current) / 1000
      lastTs.current = ts
      setTime((prev) => {
        const next = prev + dt
        if (next >= script.duration) {
          setPlaying(false)
          return script.duration
        }
        return next
      })
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [playing, script.duration])

  const poses = useMemo(() => sampleScript(script, time), [script, time])

  const openPct = useMemo(() => {
    if (!poses.ball) return 0
    const blockers = (['def1', 'def2', 'def3', 'def4', 'gk'] as ObjectKey[])
      .map((k) => poses[k])
      .filter((p): p is { x: number; y: number } => !!p)
    const { free } = computeAngleCones(poses.ball, blockers)
    return Math.round(openGoalRatio(free) * 100)
  }, [poses])

  const activeRoles = useMemo(
    () =>
      (Object.keys(script.objects) as ObjectKey[]).filter(
        (k) => script.objects[k]?.length,
      ),
    [script],
  )

  function loadScript(next: TrainingScript, syncDraft = true) {
    setScript(next)
    setTime(0)
    setPlaying(false)
    setParseError(null)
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

  return (
    <div className="mx-auto flex min-h-screen max-w-[1400px] flex-col gap-5 px-4 py-5 md:px-6 md:py-7">
      <header className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
        <div>
          <p className="text-[0.7rem] font-semibold uppercase tracking-[0.22em] text-[var(--ink-soft)]">
            Trénink brankáře
          </p>
          <h1
            className="mt-1 text-4xl font-extrabold uppercase leading-none tracking-wide text-[var(--ink)] md:text-5xl"
            style={{ fontFamily: 'var(--font-display)' }}
          >
            Brankářské úhly
          </h1>
          <p className="mt-2 max-w-xl text-[0.95rem] leading-snug text-[var(--ink-soft)]">
            Sleduj žlutý kužel — volná vs. cloněná část brány. Načti skript
            situace a přehraj pohyb míče, clonění a náběhy.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {DEMOS.map((d) => (
            <button
              key={d.id}
              type="button"
              onClick={() => loadScript(d.script)}
              className="rounded-md border border-[var(--panel-border)] bg-white/70 px-3.5 py-2 text-sm font-semibold text-[var(--ink)] shadow-sm transition hover:border-[var(--accent-deep)] hover:bg-white"
            >
              {d.label}
            </button>
          ))}
        </div>
      </header>

      <div className="grid flex-1 gap-4 lg:grid-cols-[minmax(0,1.55fr)_minmax(300px,0.9fr)]">
        <section className="flex min-h-[420px] flex-col gap-3">
          <div className="relative min-h-[380px] flex-1 overflow-hidden rounded-2xl border border-[var(--panel-border)] bg-[var(--panel)] shadow-[0_20px_50px_rgba(20,50,30,0.12)] md:min-h-[520px]">
            <PitchCanvas poses={poses} className="absolute inset-0 h-full w-full" />
          </div>

          <div className="flex flex-col gap-3 rounded-2xl border border-[var(--panel-border)] bg-white/75 p-3 backdrop-blur-sm md:flex-row md:items-center">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  if (playing) {
                    setPlaying(false)
                    return
                  }
                  if (time >= script.duration) setTime(0)
                  setPlaying(true)
                }}
                className="rounded-md bg-[var(--ink)] px-4 py-2 text-sm font-semibold text-white transition hover:bg-black"
              >
                {playing ? 'Pauza' : time >= script.duration ? 'Znovu' : 'Play'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setPlaying(false)
                  setTime(0)
                }}
                className="rounded-md border border-[var(--panel-border)] bg-white px-3 py-2 text-sm font-semibold text-[var(--ink-soft)] hover:bg-[var(--panel)]"
              >
                Reset
              </button>
              <span className="ml-1 text-sm tabular-nums text-[var(--ink-soft)]">
                {formatTime(time, script.duration)}
              </span>
            </div>

            <label className="flex flex-1 items-center gap-3 md:px-2">
              <span className="sr-only">Čas přehrávání</span>
              <input
                type="range"
                min={0}
                max={script.duration}
                step={0.05}
                value={time}
                onChange={(e) => {
                  setPlaying(false)
                  setTime(Number(e.target.value))
                }}
                className="h-2 w-full cursor-pointer appearance-none rounded-full bg-[var(--panel-border)] accent-[var(--accent-deep)]"
              />
            </label>

            <div className="flex items-center gap-2 rounded-md bg-[var(--panel)] px-3 py-2 text-sm">
              <span
                className="inline-block h-2.5 w-2.5 rounded-sm bg-[var(--accent)]"
                aria-hidden
              />
              <span className="font-semibold tabular-nums text-[var(--ink)]">
                Volný úhel {openPct}&nbsp;%
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-[var(--ink-soft)]">
            <span className="font-semibold text-[var(--ink)]">
              {script.name ?? 'Bez názvu'}
            </span>
            {activeRoles.map((key) => (
              <span key={key} className="inline-flex items-center gap-1.5">
                <span
                  className="inline-block h-2.5 w-2.5 rounded-full"
                  style={{
                    background:
                      key === 'ball'
                        ? '#ddd'
                        : key === 'gk'
                          ? 'var(--gk)'
                          : key.startsWith('def')
                            ? 'var(--def)'
                            : 'var(--att)',
                    border: key === 'ball' ? '1px solid #666' : undefined,
                  }}
                />
                {ROLE_LABELS[key]}
              </span>
            ))}
          </div>
        </section>

        <aside className="flex flex-col gap-3 rounded-2xl border border-[var(--panel-border)] bg-white/80 p-4 shadow-[0_12px_40px_rgba(20,50,30,0.08)] backdrop-blur-sm">
          <div>
            <h2
              className="text-2xl font-bold uppercase tracking-wide text-[var(--ink)]"
              style={{ fontFamily: 'var(--font-display)' }}
            >
              Skript situace
            </h2>
            <p className="mt-1 text-sm text-[var(--ink-soft)]">
              Vlož JSON (Load paste) nebo načti soubor .json. Klíče:{' '}
              <code className="rounded bg-[var(--panel)] px-1 text-[0.8rem]">
                ball, gk, def1–4, att1–3
              </code>
              .
            </p>
          </div>

          <textarea
            value={draft}
            onChange={(e) => {
              setDraft(e.target.value)
              setParseError(null)
            }}
            spellCheck={false}
            className="min-h-[280px] flex-1 resize-y rounded-xl border border-[var(--panel-border)] bg-[#fbfdf9] p-3 font-mono text-[0.78rem] leading-relaxed text-[var(--ink)] outline-none focus:border-[var(--accent-deep)]"
            aria-label="JSON skript"
          />

          {parseError && (
            <p
              className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-[var(--danger)]"
              role="alert"
            >
              {parseError}
            </p>
          )}

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={handleLoadPaste}
              className="rounded-md bg-[var(--accent)] px-4 py-2.5 text-sm font-bold text-[#3a2200] transition hover:bg-[var(--accent-deep)] hover:text-white"
            >
              Load paste
            </button>
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="rounded-md border border-[var(--panel-border)] bg-white px-4 py-2.5 text-sm font-semibold text-[var(--ink)] hover:bg-[var(--panel)]"
            >
              Load script
            </button>
            <input
              ref={fileRef}
              type="file"
              accept="application/json,.json"
              className="hidden"
              onChange={(e) => {
                void handleFile(e.target.files?.[0])
                e.target.value = ''
              }}
            />
            <button
              type="button"
              onClick={() => setDraft(scriptToPrettyJson(script))}
              className="rounded-md border border-transparent px-3 py-2.5 text-sm font-semibold text-[var(--ink-soft)] hover:text-[var(--ink)]"
            >
              Obnovit text
            </button>
          </div>

          <div className="mt-auto rounded-xl bg-[var(--panel)] p-3 text-sm leading-relaxed text-[var(--ink-soft)]">
            <p className="font-semibold text-[var(--ink)]">Jak číst scénu</p>
            <ul className="mt-1.5 list-disc space-y-1 pl-4">
              <li>Branka je dole (y = 0), hřiště nahoru do 35&nbsp;m.</li>
              <li>Žlutý kužel = volný úhel na bránu z pozice míče.</li>
              <li>Tmavší výseč = clonění obránců / brankáře.</li>
              <li>Řídké keyframy (start, přihrávka, střela) — aplikace interpoluje.</li>
            </ul>
          </div>
        </aside>
      </div>
    </div>
  )
}

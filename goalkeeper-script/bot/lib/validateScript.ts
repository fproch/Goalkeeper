/** Deterministic Goalkeeper JSON script checks (same contract as the trainer app). */

export const OBJECT_KEYS = [
  "ball",
  "gk",
  "def1",
  "def2",
  "def3",
  "def4",
  "att1",
  "att2",
  "att3",
] as const;

export type ObjectKey = (typeof OBJECT_KEYS)[number];

export type Keyframe = { t: number; x: number; y: number };

export type ScriptObjects = Partial<Record<ObjectKey, Keyframe[]>>;

export type TrainingScript = {
  name?: string;
  duration: number;
  objects: ScriptObjects;
};

export type ValidateOk = {
  ok: true;
  script: TrainingScript;
  prettyJson: string;
  warnings: string[];
};

export type ValidateErr = {
  ok: false;
  error: string;
  details: string[];
};

const PITCH_W = 68;
const PITCH_D = 35;
const EDGE = 1;

function isObjectKey(key: string): key is ObjectKey {
  return (OBJECT_KEYS as readonly string[]).includes(key);
}

function clampCoord(x: number, y: number): { x: number; y: number } {
  return {
    x: Math.min(PITCH_W - EDGE, Math.max(EDGE, x)),
    y: Math.min(PITCH_D - EDGE, Math.max(0, y)),
  };
}

function normalizeKeyframes(
  raw: unknown,
  key: ObjectKey,
  details: string[],
): Keyframe[] | null {
  if (!Array.isArray(raw) || raw.length === 0) {
    details.push(`„${key}“ musí být neprázdné pole keyframů.`);
    return null;
  }
  const frames: Keyframe[] = [];
  for (let i = 0; i < raw.length; i++) {
    const item = raw[i];
    if (!item || typeof item !== "object") {
      details.push(`„${key}[${i}]“ není objekt {t,x,y}.`);
      return null;
    }
    const rec = item as Record<string, unknown>;
    const t = Number(rec.t);
    const x = Number(rec.x);
    const y = Number(rec.y);
    if (![t, x, y].every((n) => Number.isFinite(n))) {
      details.push(`„${key}[${i}]“ má neplatné t/x/y.`);
      return null;
    }
    const c = clampCoord(x, y);
    frames.push({
      t: Math.round(t * 100) / 100,
      x: Math.round(c.x * 100) / 100,
      y: Math.round(c.y * 100) / 100,
    });
  }
  frames.sort((a, b) => a.t - b.t);
  for (let i = 1; i < frames.length; i++) {
    if (frames[i].t < frames[i - 1].t) {
      details.push(`„${key}“: t musí růst.`);
      return null;
    }
  }
  return frames;
}

/** Parse + validate a Goalkeeper script from JSON text or object. */
export function validateScriptInput(input: unknown): ValidateOk | ValidateErr {
  const details: string[] = [];
  const warnings: string[] = [];

  let data: unknown = input;
  if (typeof input === "string") {
    const trimmed = input.trim();
    if (!trimmed) {
      return { ok: false, error: "Prázdný vstup.", details: [] };
    }
    // Strip optional markdown fence
    const fenced = trimmed.match(/^```(?:json)?\s*([\s\S]*?)```$/i);
    const body = fenced ? fenced[1].trim() : trimmed;
    try {
      data = JSON.parse(body);
    } catch {
      return {
        ok: false,
        error: "Neplatný JSON.",
        details: ["Zkontroluj závorky a čárky."],
      };
    }
  }

  if (!data || typeof data !== "object" || Array.isArray(data)) {
    return {
      ok: false,
      error: "Skript musí být objekt.",
      details: ["Očekáván tvar { name?, duration, objects }."],
    };
  }

  const root = data as Record<string, unknown>;
  if (
    !root.objects ||
    typeof root.objects !== "object" ||
    Array.isArray(root.objects)
  ) {
    return {
      ok: false,
      error: "Chybí povinné pole objects.",
      details: [],
    };
  }

  const objects: ScriptObjects = {};
  let maxT = 0;
  for (const [key, value] of Object.entries(
    root.objects as Record<string, unknown>,
  )) {
    if (!isObjectKey(key)) {
      details.push(
        `Neznámý klíč „${key}“. Povoleno: ball, gk, def1–def4, att1–att3.`,
      );
      continue;
    }
    const frames = normalizeKeyframes(value, key, details);
    if (!frames) continue;
    objects[key] = frames;
    maxT = Math.max(maxT, frames[frames.length - 1]?.t ?? 0);
    if (frames[0].t !== 0) {
      warnings.push(`„${key}“ nezačíná na t: 0 (první t=${frames[0].t}).`);
    }
  }

  if (details.length) {
    return { ok: false, error: "Validace selhala.", details };
  }
  if (!objects.ball) {
    return {
      ok: false,
      error: "Chybí míč (ball).",
      details: ["Každý skript musí mít ball."],
    };
  }
  if (!objects.gk) {
    return {
      ok: false,
      error: "Chybí brankář (gk).",
      details: ["Každý skript musí mít gk."],
    };
  }

  let duration =
    root.duration === undefined || root.duration === null
      ? maxT
      : Number(root.duration);
  if (!Number.isFinite(duration) || duration < 0) {
    return {
      ok: false,
      error: "duration musí být nezáporné číslo.",
      details: [],
    };
  }
  if (duration === 0) duration = Math.max(maxT, 1);
  if (maxT > duration) {
    warnings.push(
      `duration ${duration} < max t ${maxT}; duration nastaveno na max t.`,
    );
    duration = maxT;
  }
  if (duration < 3 || duration > 12) {
    warnings.push(
      `duration ${duration} s je mimo typický rozsah 3–10 s (stále OK).`,
    );
  }

  for (const key of OBJECT_KEYS) {
    const frames = objects[key];
    if (!frames) continue;
    for (const f of frames) {
      if (f.t < 0 || f.t > duration + 1e-6) {
        details.push(`„${key}“: t=${f.t} mimo 0…duration.`);
      }
      if (f.x < 0 || f.x > PITCH_W || f.y < 0 || f.y > PITCH_D) {
        details.push(`„${key}“: pozice mimo box 68×35.`);
      }
    }
  }
  if (details.length) {
    return { ok: false, error: "Validace selhala.", details };
  }

  const ball0 = objects.ball[0];
  if (ball0.y < 0.5) {
    warnings.push("Míč startuje velmi blízko brankové čáry (y≈0).");
  }

  const name =
    typeof root.name === "string" && root.name.trim()
      ? root.name.trim()
      : undefined;

  const script: TrainingScript = { name, duration, objects };
  return {
    ok: true,
    script,
    prettyJson: JSON.stringify(script, null, 2),
    warnings,
  };
}

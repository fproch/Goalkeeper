# Brankářský trénink / Goalkeeper angles trainer

## CS — Jak otevřít na iPadu

1. Zkopíruj soubor `goalkeeper-training.html` do iCloud Drive, Files, nebo pošli e-mailem / AirDropem.
2. Na iPadu otevři soubor v **Safari** (sdílení → Safari) nebo klepni na HTML ve Files a zvol Safari.
3. Otoč iPad na šířku i na výšku — plocha hřiště se přizpůsobí.
4. Pro „app-like“ zážitek: Safari → Sdílet → **Přidat na plochu**.

### Ovládání
- **Přetahuj** míč (bílá), brankáře (žlutozelený), obránce (modří) a útočníky (červení).
- Žlutý kužel = výhled z míče na tyče; **zelené** úseky brány = volné, **oranžové šrafované** = cloněné.
- Tlačítka: `+ Obránce` (2–4), `+ Útočník` (1–3), `Reset pozic`, `Clear all`.
- **Demo 1 / Demo 2** spustí vestavěné situace; Play / Pause / Stop / Restart + posuvník času.
- `Export pozic` vypíše aktuální rozmístění jako krátký JSON skript do textového pole.

## EN — Quick start

Open `goalkeeper-training.html` in Safari on iPad (or any desktop browser). Drag players and the ball; the shot cone and blocked/open goal segments update live. Use Demo 1/2 for baked-in playback, or load/paste your own JSON script.

### Script format
```json
{
  "duration": 5,
  "objects": {
    "ball": [{"t": 0, "x": 34, "y": 28}, {"t": 5, "x": 30, "y": 18}],
    "gk": [{"t": 0, "x": 34, "y": 2.5}],
    "def1": [{"t": 0, "x": 28, "y": 16}],
    "att1": [{"t": 0, "x": 20, "y": 32}]
  }
}
```
Coordinates are **meters** on the visible goal-end frame (goal at the bottom).

### Pitch geometry (FIFA)
- Full pitch reference: **105 × 68 m**
- **Visible length: 35 m** (`105 / 3`) from the goal line into the field — not a full half (52.5 m)
- Full width **68 m**; goal **7.32 m** centered on the goal line
- Goal area **18.32 × 5.5 m**; penalty area **40.32 × 16.5 m**; penalty spot **11 m**; penalty arc **r = 9.15 m**
- Halfway line / centre circle are outside the 35 m frame and are not drawn
- Uniform meters→pixels scale (no stretch). `t` is seconds.

### JSON skripty z videa / popisu
Kompletní zadání pro Cursor agenta (copy-paste do nového chatu), které z videa nebo slovního popisu vytvoří JSON skript načitatelný přes Load paste: **[script-agent-zadani.md](./script-agent-zadani.md)**.

## Files
- `goalkeeper-training.html` — single self-contained app (CSS + JS inline)
- `goalkeeper-training-readme.md` — this note
- `script-agent-zadani.md` — agent brief / zadání pro generování JSON situací

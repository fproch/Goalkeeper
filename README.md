# Goalkeeper (Brankářské úhly)

Tréninková webová aplikace pro brankáře: vizualizace střeleckého úhlu u brány (rám 68 × 35 m), clonění a náběhů podle JSON skriptu.

**Live app:** https://goalkeeper.apps.grok.bot

**Script agent:** složka [`goalkeeper-script/`](./goalkeeper-script/) — Agent SDK bot (video nebo slovní popis → JSON pro Load paste). Není druhá webová aplikace.

## Spuštění

```bash
npm install
npm run dev
```

Otevři adresu, kterou vypíše Vite (výchozí `http://127.0.0.1:3847`).

Produkční build:

```bash
npm run build
npm run preview
```

## Jak používat

1. Spusť **Demo 1** nebo **Demo 2**, nebo vlož vlastní JSON do textového pole.
2. Klepni **Load paste** (nebo **Load script** pro soubor `.json`).
3. **Play** — sleduj žlutý kužel (volná vs. cloněná část brány) a ukazatel „Volný úhel“.

## Souřadný systém

| Osa | Směr | Rozsah |
|-----|------|--------|
| x | podél brankové čáry, zleva doprava | 0 … 68 m |
| y | od brankové čáry do hřiště | 0 … 35 m |

- Počátek `(0, 0)` = levý roh na brankové čáře (branka dole).
- Tyče ≈ `x = 30.34` a `x = 37.66`, střed `x = 34`.
- Pokutový bod `(34, 11)`.

## Formát skriptu

```json
{
  "name": "Krátký český název",
  "duration": 5,
  "objects": {
    "ball": [{ "t": 0, "x": 18, "y": 20 }, { "t": 5, "x": 32, "y": 9 }],
    "gk": [{ "t": 0, "x": 34, "y": 2.4 }, { "t": 5, "x": 31, "y": 4 }],
    "def1": [{ "t": 0, "x": 30, "y": 12 }],
    "att1": [{ "t": 0, "x": 16, "y": 22 }]
  }
}
```

Povinné klíče objektů: přesně `ball`, `gk`, volitelně `def1`…`def4`, `att1`…`att3`. Keyframy `{ t, x, y }` — řídké (start, přihrávka, střela); mezi nimi aplikace interpoluje smoothstepem.

## Stack

Vite, React, TypeScript, Tailwind CSS.

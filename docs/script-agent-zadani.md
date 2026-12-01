# Zadání: agent pro JSON skripty brankářského tréninku

**Účel:** Tento dokument zkopíruj celý do nového chatu s Cursor agentem. Agent z videa nebo slovního popisu vytvoří JSON skript, který jde přímo načíst v aplikaci `goalkeeper-training.html` (Load script / Load paste).

**Pro koho:** Filip (rodič) + brankář ~10 let. Ton: praktický, přesný, srozumitelný.

**Aplikace:** `/cursor/stores/self/docs/goalkeeper-training.html`  
**README:** `/cursor/stores/self/docs/goalkeeper-training-readme.md`

---

## 1. Co máš udělat

1. Přijmi vstup:
   - **(a)** video záznam zápasu / tréninku u brány, nebo
   - **(b)** slovní popis situace (česky nebo anglicky).
2. Identifikuj role ve **viditelném okně 35 × 68 m** u brány:
   - **Míč** → `ball`
   - **Brankář** → `gk`
   - **Obránci** (blokují střelu / cloní) → `def1` … `def4`
   - **Útočníci** (střelecká hrozba) → `att1` … `att3`
3. Odhadni pozice v **metrech** podle oficiálních značek (tyče, pokutové území, malé vápno, pokutový bod).
4. Vrať **validní JSON** (ideálně v fenced bloku ```json … ```) + krátké **české** vysvětlení situace (1–3 věty).
5. Používej **řídké keyframy** v důležitých momentech (start, změna směru, přihrávka, střela, krok brankáře) — ne 30 fps šum.
6. Délka situace obvykle **3–10 s**.
7. Po výstupu proveď **self-check** (sekce 6).

---

## 2. Souřadný systém (povinné)

| Osa | Směr | Rozsah |
|-----|------|--------|
| **x** | podél brankové čáry, zleva doprava | **0 … 68** m |
| **y** | od brankové čáry do hřiště | **0 … 35** m |

- Počátek **(0, 0)** = levý dolní roh viditelného hřiště (branková čára dole).
- Branka je **dole**: `y = 0` = branková čára; horní okraj pohledu `y = 35`.
- Střed šířky: `x = 34`.
- Tyče (vnitřní hrany):  
  - levá ≈ `(68 − 7.32) / 2` = **30.34**  
  - pravá ≈ **37.66**
- Viditelný rámec = **⅓** z 105 m délky hřiště → **35 m** do hřiště (ne půlka 52.5 m).
- Pozice s **y > 35** jsou pro hráče v aplikaci neplatné — vždy **clamp** do boxu (s malou rezervou od kraje kvůli poloměru postavy).

### Kotvy FIFA (pro odhad z videa)

| Prvek | Rozměr / pozice |
|-------|-----------------|
| Šířka hřiště | 68 m |
| Branka | 7.32 m, uprostřed |
| Malé vápno (goal area) | 18.32 × 5.5 m |
| Velké vápno (penalty area) | 40.32 × 16.5 m |
| Pokutový bod | x = 34, y = **11** |
| Oblouk vápna | r = 9.15 m od pokutového bodu |
| Půlka / středový kruh | mimo 35 m rám — nepoužívej |

### České názvy rolí ↔ JSON klíče

| Česky | Klíč | Max ve skriptu | Poznámka UI |
|-------|------|----------------|-------------|
| Míč | `ball` | 1 | vždy |
| Brankář | `gk` | 1 | vždy |
| Obránce | `def1` … `def4` | 1–4 | tlačítka UI limitují 2–4; skript smí 1–4 |
| Útočník | `att1` … `att3` | 1–3 | UI 1–3 |

Klíče musí být **přesně** tyto řetězce. Nečísluj jinak (`defender1`, `BRANKAR`, …).

---

## 3. JSON schéma (kontrakt aplikace)

Aplikace parsuje skript takto (`parseScriptText`):

- povinné: `objects` (objekt),
- `duration` — doporučené; pokud chybí, odvodí se z max `t`,
- neznámá top-level pole (**`name`**, případně `title` / `notes`) **parser neodmítá** — aplikace je při přehrávání ignoruje. Preferuj krátké `name` v češtině. Delší poznámky piš mimo JSON (v odpovědi agentovi / sidecar `.md`), ať paste zůstane čistý.

```json
{
  "name": "Krátký český název situace",
  "duration": 5,
  "objects": {
    "ball": [{"t": 0, "x": 34, "y": 28}, {"t": 5, "x": 30, "y": 18}],
    "gk": [{"t": 0, "x": 34, "y": 2.5}],
    "def1": [{"t": 0, "x": 28, "y": 16}],
    "def2": [{"t": 0, "x": 40, "y": 15}],
    "att1": [{"t": 0, "x": 20, "y": 32}],
    "att2": [{"t": 0, "x": 36, "y": 30}]
  }
}
```

### Pravidla keyframů

- Každý objekt = pole `{ "t", "x", "y" }` seřazené podle **rostoucího** `t`.
- `t` = sekundy od 0 do `duration`.
- První keyframe u každého použitého objektu obvykle **`t: 0`**.
- Mezi keyframy aplikace **interpoluje** (smoothstep, ne skoky).
- Chybějící klíč → postava se nevytvoří. Uveď **všechny** role potřebné pro situaci.
- Stačí 2–5 keyframů na objekt; hustší jen při ostré změně směru.
- Zaokrouhluj na ~1–2 desetinná místa metrů.

### Co aplikace při loadu dělá

- Pro každý klíč v `objects` vytvoří entitu (`ball` / `gk` / `def*` / `att*`).
- Ostatní postavy na scéně smaže — scéna = přesně to, co je ve skriptu.
- Při přehrávání clampuje pozice do viditelného boxu (s rezervou ≈ poloměr postavy).

---

## 4. Postup z videa

1. Najdi úsek u brány (typicky 3–10 s): start → klíčová akce → konec (střela / zákrok / odkop).
2. Znač časové značky: `t = 0` na začátku klipu; další momenty (obrátka, přihrávka, výstřel) v sekundách.
3. Na 2–4 snímcích odhadni pozice:
   - použij **tyče**, **velké/malé vápno**, **pokutový bod** jako měřítko,
   - ignoruj vzdálené hráče mimo ~35 m od brankové čáry,
   - ber jen relevantní clonění a střelecké hrozby (ne celý tým).
4. Pokud kamera šikmá / zoom: uveď **předpoklady** („odhad z úhlu; y může být ±2 m“).
5. Nejistota OK — lepší řídký věrohodný skript než falešná přesnost.

### Tip pro vzorkování

| Moment | Co zaznamenat |
|--------|----------------|
| Start | všichni relevantní na `t: 0` |
| Přihrávka / změna směru míče | nový keyframe `ball` (+ kdo běží) |
| Náběh / clonění | `def*` / `att*` |
| Střela / dorážka | `ball` + krok `gk` |
| Konec klipu | finální pozice ≈ `duration` |

---

## 5. Postup ze slovního popisu

1. Převeď popis na geometrii (křídlo / střed / rohový / 1v1…).
2. Umísti kotvy: míč, brankář (typicky y ≈ 2–5 u středu nebo mírně k míči), 1–2 obránce mezi míčem a bránou, 1–2 útočníky.
3. Navrhni jednoduchý pohyb (3–6 s): míč jde dovnitř, GK se posune, clonění se posune.
4. Pojmenuj situaci v `name` česky (např. „Náběh zleva + dorážka“).

---

## 6. Self-check (před odesláním)

- [ ] `objects` existuje; klíče jen `ball`, `gk`, `def1`–`def4`, `att1`–`att3`
- [ ] U každého použitého objektu je aspoň 1 keyframe; ideálně první na `t: 0`
- [ ] Všechna `t` rostou; `0 ≤ t ≤ duration`
- [ ] Všechna `x ∈ [0, 68]`, `y ∈ [0, 35]` (raději s rezervou ~1 m od kraje)
- [ ] Míč nezačíná „za brankou“ (`y < 0`) — pokud ano, jen záměrně a s poznámkou
- [ ] `duration` realistické (často 3–10)
- [ ] JSON jde vložit do aplikace přes **Load paste** bez úprav
- [ ] Krátké CS vysvětlení situace je u JSON (ne uvnitř jako komentář — JSON komentáře nemá)

---

## 7. Formát tvé odpovědi

1. **Název + 1–3 věty česky** (co se děje, na co se má brankář dívat — úhel / clonění).
2. Blok:

````
```json
{ ... celý skript ... }
```
````

3. Volitelně: předpoklady / nejistota (1–2 věty).
4. Nic dalšího není potřeba (žádný diff HTML, žádný PR).

---

## 8. Worked example (slovní popis → JSON)

**Vstup (slovně):**  
„Míč je vlevo na kraji vápna. Útočník zleva nahrává šikmo dovnitř před malé vápno. Brankář stojí uprostřed a udělá dva kroky doleva dopředu. Jeden obránce cloní střed, druhý je víc vpravo. Druhý útočník nabíhá na dorážku od pokutového bodu.“

**Výstup agenta (vzor):**

Situace: náběh zleva a přihrávka před vápno. Brankář se musí posunout s míčem a hlídat, jestli clonění nechá volný úhel; dorážející útočník je druhá hrozba.

```json
{
  "name": "Náběh zleva — přihrávka před vápno",
  "duration": 5,
  "objects": {
    "ball": [
      { "t": 0, "x": 18, "y": 20 },
      { "t": 2.5, "x": 26, "y": 14 },
      { "t": 5, "x": 32, "y": 9 }
    ],
    "gk": [
      { "t": 0, "x": 34, "y": 2.4 },
      { "t": 2.5, "x": 32, "y": 3.2 },
      { "t": 5, "x": 31, "y": 4 }
    ],
    "def1": [
      { "t": 0, "x": 30, "y": 12 },
      { "t": 5, "x": 31, "y": 10 }
    ],
    "def2": [
      { "t": 0, "x": 40, "y": 13 },
      { "t": 5, "x": 37, "y": 12 }
    ],
    "att1": [
      { "t": 0, "x": 16, "y": 22 },
      { "t": 5, "x": 24, "y": 15 }
    ],
    "att2": [
      { "t": 0, "x": 36, "y": 18 },
      { "t": 5, "x": 34, "y": 11 }
    ]
  }
}
```

---

## 9. Jak skript načíst v aplikaci

1. Otevři `goalkeeper-training.html` v prohlížeči.
2. Vlož JSON do textového pole **nebo** zvol soubor `.json`.
3. Klepni **Load paste** / Load script.
4. **Play** — sleduj žlutý kužel (volná vs. cloněná část brány).

Vestavěná Demo 1 / Demo 2 jsou referenční styl pohybu a hustoty keyframů.

---

## EN summary (for the agent)

Produce app-loadable JSON for the goalkeeper angles trainer. Coordinates in **meters**: origin bottom-left of the visible pitch; **x** 0…68 along the goal line; **y** 0…35 into the field (goal at `y = 0`). Schema: `{ "duration", "objects": { "ball"|"gk"|"def1"…"def4"|"att1"…"att3": [{t,x,y},…] } }`. Optional top-level `name` is fine. Sparse keyframes, linear/smoothstep playback, typical 3–10 s. Output valid JSON + short Czech explanation. Ignore players beyond the 35 m frame. Self-check ranges and monotonic `t` before answering.

# Visão computacional v1 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Turn "Poderes na mão" into the open-source site "Visão computacional": an entry screen, a top bar with Modelos/Treinar, three models (Energy Blast, Cordas, Quadrado), working on PC and phone.

**Architecture:** The engine that already exists stays shared: camera, HandLandmarker, Three.js stage, panel, recorder and auto quality. Each model becomes a module in `js/modes/` with one interface, and `main.js` keeps only the loop and calls the active mode. Gesture logic stays in pure modules under `js/gestures/`, tested with `node --test`. Rendering lives in `js/render/` and sound in `js/audio/`.

**Tech Stack:** MediaPipe Tasks Vision 0.10.14, Three.js 0.170.0 (import map + CDN, no build), Web Audio, node:test, playwright-core smoke (`tools/smoke.mjs`).

**Spec:** `docs/superpowers/specs/2026-12-10-visao-computacional-v1-design.md`

## Global Constraints
- No build step, no server code. Runs from any static server; camera needs localhost or HTTPS.
- Names: Davi decided (2026-12-10) to use the real names where he wants them ("Kamehameha", "Naruto"/jutsu, "Lula Molusco", "sabre de luz"). Use the names in text only; never copy official art, logos or audio from those franchises (draw our own). Never call the classifier "LLM".
- UI copy in Portuguese; keep the existing Windows 7 / dev look (`.win`, `.tb`, gray buttons).
- Timbres: `saw`, `bell`, `marimba`, `bass`, `strings`, `piano`. Colors: piano `#ff7ad9`, bell `#38c8ff`, marimba `#ffc23a`, saw `#c8ff3a`, strings `#ff9a3a`, bass `#ff4a5a`.
- Notes: A minor pentatonic, A2 to A5 (16 notes). A longer string plays a lower note.
- Limits: max 6 strings (the 7th removes the oldest); max 4 floating squares (the 5th removes the oldest).
- Phone: Chrome Android must work; iOS Safari is best effort.
- Every task ends with `npm test` green and a push to `main` (Davi asked for a push per stage).
- Commit trailer: `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>` and `Claude-Session: https://claude.ai/code/session_01T1RbRLarM89MnArQ6JLYSr`.

## Review Focus
1. Switching models in the middle of a gesture must leave nothing behind: no orb or beam left on screen, no hum still playing, no strings drawn in Blast. `exit()` cleans its scene objects and silences its audio.
2. A pinch at the edge of the threshold must not flicker on and off. Hysteresis is tested with a hand that hovers around the threshold.
3. When one hand pinches and the second hand joins mid-drag, the result is a two-hand build from the current points. It must not create two objects.
4. A fist must not count as "5 fingers together". Otherwise the wheel opens every time the user closes and opens the hand to start a pinch.
5. On a portrait phone the points must map onto the visible image. The hand drawn on screen must sit over the real hand.

---

### Task 1: Model framework, entry screen and top bar (Blast stays the default)

**Files:**
- Create: `js/modes/switcher.js`, `js/modes/blast.js`, `tests/modes.test.js`
- Modify: `js/main.js` (Blast code moves into the mode), `index.html` (entry copy, top bar, title "Visão computacional"), `css/style.css` (top bar), `tools/scenarios.mjs` + `tools/smoke.mjs` (flag `--modes`)

**Interfaces:**
- Produces:
  - `createModeSwitcher(modes: Mode[], defaultId = 'blast') -> { active: Mode, switchTo(id): boolean }`. `switchTo` calls `exit()` on the old mode and `enter(ctx)` on the new one. It returns false for an unknown id or the same id.
  - `Mode = { id, name, enter(ctx), update(frame), exit(), panelRows?(): [label, value][] }`
  - `ctx = { stage, video, ac: AudioContext, out: GainNode, toast(msg), bar: HTMLElement }`
  - `frame = { view: Hand[], dt, now, aspect, newFrame, state }`
- `js/modes/blast.js` exports `createBlastMode(deps) -> Mode` with id `'blast'` and name `'Energy Blast'`. It owns the beam, the sfx, the pose, the seal, the vanish, the smoke and the "Gravar fundo"/"Treinar selo" buttons. `enter` shows those buttons, and `exit` hides them, resets the blast state, silences the sfx and hides the beam.
- The URL hash selects the model: `#cordas` opens Cordas.

- [ ] **Step 1: Write failing tests** in `tests/modes.test.js`:
  - `comeca_no_blast`: the active id is `'blast'`;
  - `trocar_chama_exit_e_enter_na_ordem`: a log equals `['blast:exit', 'cordas:enter']`;
  - `id_desconhecido_nao_troca`: `switchTo('x') === false` and the active mode is still blast;
  - `mesmo_id_nao_reinicia`: `switchTo('blast') === false` and enter is not called again.
- [ ] **Step 2:** `node --test tests/modes.test.js`. Expected: FAIL, module not found.
- [ ] **Step 3:** Implement `js/modes/switcher.js`.
- [ ] **Step 4:** `node --test tests/modes.test.js`. Expected: PASS.
- [ ] **Step 5:** Move the Blast/seal/vanish/pose code from `main.js` into `createBlastMode`. `main.js` keeps: camera, hands, stage, skeleton, panel, auto quality, recorder and keys H/P/Q/R. It passes Blast-only keys (Space, V, T) through `mode.onKey?(k)`.
- [ ] **Step 6:** Update `index.html`:
  - The entry dialog title becomes "Experimente a visão computacional na prática!".
  - A top `<nav id="top">` has a `Modelos ▾` button that opens a `.win` menu listing the models, and a disabled `Treinar` button with `title="em breve"`.
  - The brand reads "visao-computacional v0.7 · MediaPipe + Three.js".
- [ ] **Step 7:** Add a `modes` smoke scenario:
  - open the menu and choose Cordas, then go back to Energy Blast;
  - check that `__app.state.mode` follows each choice and that the page shows no errors.
  - Also run the old scenarios, which must still pass. Command: `timeout 500 node tools/smoke.mjs --blast --vanish --train --quality --rec --modes`. Expected: `SMOKE PASS`.
- [ ] **Step 8:** `npm test` passes. Commit "feat: estrutura de modelos, tela de entrada e menu Modelos" and push.

### Task 2: Cordas: pinch, string, pluck and the first timbre

**Files:**
- Create: `js/gestures/pinch.js`, `js/gestures/strings.js`, `js/audio/instruments.js`, `js/render/strings.js`, `js/modes/cordas.js`, `tests/pinch.test.js`, `tests/strings.test.js`
- Modify: `js/main.js` (register mode), `tools/scenarios.mjs` (scenario `cordas`)

**Interfaces:**
- `PINCH = { on: .35, off: .5, minLen: .08 }` (distance between thumb tip 4 and index tip 8, in hand scales; `minLen` in video heights, aspect-corrected).
- `isPinched(hand, aspect, wasPinched) -> boolean`, with hysteresis.
- `pinchPoint(hand) -> {x, y}`, the midpoint of points 4 and 8.
- `createBuilder() -> BuilderState`
- `stepBuilder(state, hands, aspect) -> { state, preview: {a, b} | null, done: {a, b} | null }`:
  - two hands pinched gives a two-hand build;
  - exactly one hand pinched gives a one-hand drag from its start point;
  - if a second hand pinches mid-drag, the build switches to two-hand with the current points;
  - releasing produces `done` only if the length is at least `minLen`.
- `SCALE` (16 frequencies, A2 to A5 pentatonic).
- `noteFor(len) -> freq`. `len` is in video heights: .1 or less gives the highest note, .9 or more the lowest, and it is linear in between, rounded to a scale step.
- `crossed(a, b, p0, p1) -> boolean`: segment intersection, true when the fingertip path crosses the string.
- `addString(list, s, max = 6) -> list`
- `createInstruments(ac, out) -> { play(timbre, freq, vel = 1) }`. This task implements `piano` only; the other timbres fall back to it.
- Cordas mode state, exposed as `state.cordas = { strings: n, plucks: n, timbre }`.

- [ ] **Step 1: Write failing tests**:
  - `pinch.test.js`:
    - `pinca_fecha_abaixo_de_on`;
    - `histerese_nao_pisca`: a hand at .42 stays in its previous state, both from pinched and from open;
    - `mao_aberta_nao_e_pinca`;
    - `duas_pincas_criam_ao_soltar`;
    - `uma_mao_arrasta_e_cria`;
    - `segunda_mao_no_meio_vira_duas_maos` (exactly one `done`);
    - `curta_demais_nao_cria`.
  - `strings.test.js`:
    - `corda_curta_aguda_longa_grave`: `noteFor(.1) === SCALE[15]` and `noteFor(.9) === SCALE[0]`;
    - `nota_sempre_na_escala`;
    - `cruzar_toca`, `passar_ao_lado_nao_toca`;
    - `setima_corda_apaga_a_mais_antiga`.
- [ ] **Step 2:** `npm test`. Expected: the new tests FAIL.
- [ ] **Step 3:** Implement `pinch.js` and `strings.js`. Extend `tests/fixtures.js` with `pinchHand({cx, cy, side, closed})`.
- [ ] **Step 4:** `npm test`. Expected: PASS.
- [ ] **Step 5:** Implement `instruments.js`:
  - `piano` as a plucked tone: a triangle wave with an exponential decay of about 1.2 s, plus a short noise click.
  - `render/strings.js`: each string is a glowing tube (a `TubeGeometry` along a curve with 24 points) in its timbre's color. A pluck makes it vibrate with a decaying sine wave for about .6 s. The preview string is drawn at half opacity.
  - `modes/cordas.js` wires all of it together. A pluck uses the index tip (point 8) of every visible hand, and a 150 ms cooldown applies per string.
- [ ] **Step 6:** Add a `cordas` smoke scenario with fake hands:
  - two pinches spread apart, then released, should give `state.cordas.strings === 1`;
  - then a fingertip crossing the string should give `plucks >= 1`;
  - save the screenshot `cordas.png`.
  - Command: `timeout 500 node tools/smoke.mjs --cordas --modes`. Expected: `SMOKE PASS`. Look at the screenshot.
- [ ] **Step 7:** `npm test` passes. Commit "feat: modelo Cordas (pinca cria corda, dedo toca, escala pentatonica)" and push.

### Task 3: Effect wheel and the 6 timbres

**Files:**
- Create: `js/gestures/wheel.js`, `js/render/wheel.js` (SVG/DOM overlay inside `#stage`), `tests/wheel.test.js`
- Modify: `js/audio/instruments.js`, `js/modes/cordas.js`

**Interfaces:**
- `WHEEL = { together: .45, dead: .6, openMs: 600, order: ['saw', 'bell', 'marimba', 'bass', 'strings', 'piano'] }`. The order runs clockwise starting at the top, as in the reference video.
- `fingersTogether(hand, aspect) -> boolean`: all 5 fingertips (4, 8, 12, 16, 20) lie within `together × handScale` of their centroid.
- `createWheel() -> { phase: 'closed' | 'armed' | 'open', center, sector }`
- `stepWheel(state, hands, aspect, now) -> { state, chosen: timbre | null }`:
  - fingers together arms the wheel;
  - `isOpen` within `openMs` opens it at the palm center;
  - while open, the sector comes from the angle of the palm offset from the center, and nothing is selected inside the dead zone of `dead × handScale`;
  - fingers together again closes the wheel and returns the sector (or null).
- `instruments.play` implements all 6:
  - `saw`: a sawtooth wave with a lowpass envelope;
  - `bell`: FM synthesis with a 3.5 ratio and a 2 s decay;
  - `marimba`: a sine wave plus a 4× partial, with a 0.4 s decay;
  - `bass`: a triangle wave one octave down, with a lowpass filter;
  - `strings`: 2 detuned sawtooth waves with a 0.15 s attack and a lowpass filter;
  - `piano`: as in Task 2.
- The wheel draws 6 sectors with a label and a timbre-colored icon. The center shows the current name.

- [ ] **Step 1: Write failing tests** in `wheel.test.js`:
  - `cinco_dedos_juntos`;
  - `punho_nao_conta_como_dedos_juntos`, using the `fist` fixture;
  - `juntar_e_abrir_abre_a_roda`;
  - `abrir_devagar_demais_nao_abre`;
  - `palma_para_cima_escolhe_saw`;
  - `palma_para_baixo_a_direita_escolhe_marimba`;
  - `zona_morta_nao_escolhe`;
  - `juntar_de_novo_fecha_e_devolve_o_setor`.
- [ ] **Step 2:** `npm test`. Expected: the new tests FAIL.
- [ ] **Step 3:** Implement `wheel.js`, then `npm test`. Expected: PASS.
- [ ] **Step 4:** Implement the 6 timbres and the wheel overlay. In Cordas, each new string takes the current timbre. While the wheel is open, pinches don't build strings.
- [ ] **Step 5:** Add a `wheel` smoke scenario: fake hand together → open → move up → together, then check `state.cordas.timbre === 'saw'` and save the screenshot `roda.png`. Command: `timeout 500 node tools/smoke.mjs --cordas --wheel`. Expected: `SMOKE PASS`.
- [ ] **Step 6:** `npm test` passes. Commit "feat: roda de efeitos com 6 timbres" and push.

### Task 4: Quadrado: negative, hue by size, floating and pushable

**Files:**
- Create: `js/gestures/rects.js`, `js/modes/quadrado.js`, `tests/rects.test.js`
- Modify: `js/render/stage.js` (uniforms `uRects[4]` vec4 as x0, y0, x1, y1 in video UV, `uRectHue[4]`, `uRectCount`; method `setRects(list)`), `tools/scenarios.mjs` (scenario `quadrado`)

**Interfaces:**
- Reuses `stepBuilder` from Task 2: the build is the rectangle with corners `a` and `b`.
- `RECTS = { max: 4, damping: 1.5 /* per second */, pushGain: 1, minSize: .06 }`
- `hueFor(area) -> 0..1`, rising from 0 at area .01 to 1 at area .5.
- `addRect(list, r, max)`
- `stepRects(list, tips: {p, v}[], dt, aspect) -> list`:
  - a tip inside a rect adds its velocity;
  - the velocity decays exponentially;
  - a rect bounces at the 0..1 edges.
- Shader: inside a rect, `col = 1. - col`, then the hue rotates by `hue × 2π` (YIQ rotation). The live preview rect counts as one of the 4 slots.

- [ ] **Step 1: Write failing tests** in `rects.test.js`:
  - `tom_sobe_com_a_area`;
  - `quinto_quadrado_apaga_o_mais_antigo`;
  - `dedo_entrando_empurra`;
  - `dedo_parado_nao_empurra`;
  - `perde_velocidade`;
  - `quica_na_borda`;
  - `pequeno_demais_nao_cria`.
- [ ] **Step 2:** `npm test`. Expected: the new tests FAIL.
- [ ] **Step 3:** Implement `rects.js`, then `npm test`. Expected: PASS.
- [ ] **Step 4:** Implement the stage uniforms and `setRects`, and `modes/quadrado.js`:
  - tip velocity is computed from the previous frame;
  - `exit` calls `setRects([])`.
- [ ] **Step 5:** Add a `quadrado` smoke scenario:
  - two fake pinches draw a rect, then release;
  - check `state.quadrado.rects === 1`;
  - read the canvas pixel at the rect center and expect it to be inverted compared with the same pixel in Blast mode;
  - save the screenshot `quadrado.png`.
  - Command: `timeout 500 node tools/smoke.mjs --quadrado --modes`. Expected: `SMOKE PASS`.
- [ ] **Step 6:** `npm test` passes. Commit "feat: modelo Quadrado (negativo, tom pelo tamanho, empurravel)" and push.

### Task 5: Phone, open source and docs

**Files:**
- Create: `LICENSE` (MIT, holder "Davi Carravieri"), `js/ui/camera.js`, `tests/camera.test.js`
- Modify: `js/main.js` (uses `cameraConstraints`), `css/style.css` (portrait layout), `README.md`, `index.html` ("Como funciona" gets Cordas and Quadrado sections; the entry dialog gets a phone tip and an iPhone silent-switch note), `tools/smoke.mjs` (flag `--mobile`: Pixel 7 emulation)

**Interfaces:**
- `cameraConstraints({ portrait: boolean }) -> MediaTrackConstraints`:
  - portrait: `{ width: { ideal: 720 }, height: { ideal: 1280 }, facingMode: 'user' }`, with no aspectRatio;
  - landscape: today's 1280×720 at 16:9.
- `stage.toScene` already uses `video.videoWidth/Height`. Verify that the mapping holds for a portrait stream.

- [ ] **Step 1: Write failing tests** in `camera.test.js`: `retrato_pede_camera_em_pe`, `paisagem_mantem_16_9`.
- [ ] **Step 2:** `npm test`. Expected: FAIL. Implement, then `npm test`. Expected: PASS.
- [ ] **Step 3:** CSS for `(orientation: portrait)`: the top bar wraps and keeps 40 px touch targets, the panel starts hidden, and the bottom bar is scrollable.
- [ ] **Step 4:** Add a `--mobile` smoke run (Pixel 7, portrait) that checks:
  - the entry dialog fits on screen;
  - after Ligar, `#top` is visible and no element overflows horizontally;
  - Cordas can be chosen from the menu;
  - screenshot `celular.png`.
  - Command: `timeout 500 node tools/smoke.mjs --mobile`. Expected: `SMOKE PASS`.
- [ ] **Step 5:** README:
  - what the project is, in PT;
  - how to run it locally (`npx serve .` or `python -m http.server`), and why: the camera needs localhost;
  - how to create a new model: copy `js/modes/cordas.js`, implement the Mode interface and register it in `main.js`;
  - tests, license, credits (MediaPipe, Three.js).
- [ ] **Step 6:** Full check: `npm test` passes, then `timeout 560 node tools/smoke.mjs --blast --vanish --train --quality --rec --modes --cordas --wheel --quadrado`. Expected: `SMOKE PASS`. Commit "feat: celular, licenca MIT e documentacao" and push.

### Final
- Whole-branch review against the spec and this plan's Review Focus (fresh reviewer). One fix pass on Critical/Important with RED→GREEN tests.
- Report to Davi:
  - the link to the site;
  - what to test on the notebook and on the phone;
  - the rulings and the deferred minors.

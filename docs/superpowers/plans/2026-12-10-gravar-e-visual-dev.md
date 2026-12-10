# Gravar diagnóstico + visual de dev: plano

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans. Steps use checkbox (`- [ ]`) syntax.

**Goal:** Botão Gravar que baixa vídeo + JSON de diagnóstico, e interface restilizada como Windows 7.
**Architecture:** `js/debug/framelog.js` puro (testado) monta o registro; `js/debug/recorder.js` liga MediaRecorder + download; `main.js` alimenta o log a cada quadro; `css/style.css` reescrito.
**Tech Stack:** igual ao projeto (sem build, node:test, smoke com Chrome).
**Spec:** `docs/superpowers/specs/2026-12-10-gravar-e-visual-dev-design.md`

## Global Constraints
- Um botão só: "Gravar" / tecla R; para em 60 s; baixa `diagnostico-HORA.webm` e `.json`.
- Sem áudio na gravação.
- Visual: Segoe UI/Tahoma, botões gradiente cinza, borda #707070, raio 3px.

## Review Focus
1. Gravar sem nenhuma mão na tela: o JSON tem quadros com `hands: []`, sem erro.
2. Navegador sem MediaRecorder/webm: o botão avisa em vez de quebrar (tenta mp4).
3. Clicar Gravar duas vezes rápido: não cria dois gravadores.
4. Parar em 60 s automaticamente.

---

### Task 1: Registro de quadros (puro)
**Files:** Create `js/debug/framelog.js`, `tests/framelog.test.js`
**Interfaces:** `createFrameLog(meta) -> { add(frame), get length, toJSON() }`. `frame = { t, fps, quality, hands: Hand[], aspect, blast, vanish, gesture, sealConf }`. Cada quadro gravado: `{ t, fps, q, hands: [{ side, score, scale, open, pts: [[x,y,z]x21] }], palmDist /*em escalas, null se <2 mãos*/, blast: { phase, charge, aim }, vanish, gesture, sealConf }`, números com 3 casas.
- [ ] Testes que falham: quadro sem mãos → `hands: []`, `palmDist: null`; duas mãos juntas (fixture `pair`) → `palmDist` ≈ 1,2 e `open: true`; números arredondados a 3 casas; `toJSON().meta` preserva o meta e `frames.length === length`.
- [ ] Implementar, `npm test` verde, commit.

### Task 2: Gravador + botão
**Files:** Create `js/debug/recorder.js`; Modify `index.html`, `js/main.js`, `tools/scenarios.mjs`, `tools/smoke.mjs`
**Interfaces:** `createRecorder(canvas, { maxSec = 60, onTick(sec), onStop() }) -> { start(), stop(), get recording }`. Mime: primeiro `video/webm;codecs=vp9`, depois `vp8`, `webm`, `mp4`. Ao parar: baixa vídeo e JSON (`<a download>`).
- [ ] Smoke `--rec`: clica Gravar, espera 2 s, clica de novo; espera 2 downloads (`.webm|.mp4` e `.json`); o JSON tem `frames.length > 5`. Ver falhar.
- [ ] Implementar; smoke verde; commit.

### Task 3: Visual Windows 7
**Files:** Modify `css/style.css`, `index.html` (barras de título nos painéis, textos sem neon)
- [ ] Reescrever o CSS; capturas de tela (início, palco com painel e treino, seção como funciona, celular) conferidas.
- [ ] Rodar todos os smokes; commit; push.

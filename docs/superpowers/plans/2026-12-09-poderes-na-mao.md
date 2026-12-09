# Poderes na mão: plano de implementação

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Página web em que a webcam rastreia as mãos e os gestos soltam dois poderes: um raio de energia que segue as mãos e um selo que faz a pessoa sumir numa fumaça.

**Architecture:** Site estático sem build (ES modules + import map), servido pelo GitHub Pages. A visão computacional roda no navegador com MediaPipe Tasks Vision. A lógica dos gestos fica em módulos puros, testados com `node --test`. O render é Three.js: o vídeo espelhado é uma textura, os efeitos usam blending aditivo e o bloom vem do pós-processamento.

**Tech Stack:** HTML/CSS/JS (ES2022), Three.js 0.170.0, @mediapipe/tasks-vision 0.10.14, node:test (Node 22) para os testes, playwright-core + Chrome com câmera falsa para o teste de fumaça.

**Spec:** `docs/superpowers/specs/2026-12-09-poderes-na-mao-design.md`

## Global Constraints

- Roda só no navegador (Chrome/Edge), sem instalar nada; a câmera exige HTTPS (GitHub Pages).
- Enquadramento 16:9; vídeo pedido em 1280×720.
- Meta: ≥ 25 FPS no notebook; seletor de qualidade `alta | media | leve`.
- Nomes públicos genéricos: "Energy Blast" e "Selo da fumaça". Nada de Dragon Ball/Naruto na página.
- Interface em português.
- Sem botão de gravar: o Davi grava a tela.
- Bibliotecas por CDN com versão fixa: `https://cdn.jsdelivr.net/npm/three@0.170.0/...` e `https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/...`.
- Modelos: `https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task` e `https://storage.googleapis.com/mediapipe-models/image_segmenter/selfie_segmenter/float16/latest/selfie_segmenter.tflite`.
- Cada etapa termina com push em `main` do repositório `DaviCarravieri/poderes-na-mao` e a página funcionando no Pages.
- `?debug` na URL expõe `window.__app` (estado) e `window.__fakeHands` (injeção de mãos) para os testes; sem `?debug`, nada disso existe.

## Review Focus

1. Uma mão some por alguns quadros durante o disparo (oclusão): o raio não pode piscar. Tolerância de 0,3 s.
2. Acenar com uma mão nunca carrega nem dispara: carga exige duas mãos abertas e juntas.
3. O modelo detecta a mesma mão duas vezes (palmas a menos de 0,5 × escala): tratar como uma mão só.
4. Câmera negada ou ausente: mensagem clara na tela inicial e botão para tentar de novo, sem tela preta.
5. Selo feito antes de gravar o fundo: solta só a fumaça e avisa "Grave o fundo primeiro"; não some com a pessoa nem quebra.

---

## Estrutura de arquivos

```
index.html              tela inicial, palco, painel, import map
css/style.css
js/main.js              boot, câmera, laço por quadro, liga tudo
js/vision/hands.js      wrapper do HandLandmarker → Hand[]
js/vision/segmenter.js  wrapper do ImageSegmenter → máscara (etapa 3)
js/gestures/geometry.js funções puras sobre Hand
js/gestures/blast.js    máquina de estados do Energy Blast (pura)
js/gestures/vanish.js   linha do tempo do sumiço (pura)
js/gestures/seal.js     classificador k-NN do selo (puro)
js/render/stage.js      renderer, câmera ortográfica, vídeo, composição, bloom, qualidade
js/render/skeleton.js   raio-x das mãos
js/render/beam.js       raio de energia
js/render/smoke.js      partículas de fumaça
js/ui/panel.js          painel "por dentro"
js/ui/train.js          tela de treino do selo (etapa 4)
assets/seal-model.json  modelo padrão do selo (etapa 4)
tests/*.test.js         testes dos módulos puros
tools/smoke.mjs         teste de fumaça no Chrome com câmera falsa
package.json            só devDependencies de teste
```

**Tipo comum** (usado por todos os módulos de gestos):
`Hand = { points: Array<{x:number,y:number,z:number}> /*21 pontos, já espelhados: x = 1 - x_mediapipe, 0..1*/, handedness: 'Left'|'Right', score: number }`.
`aspect = largura/altura do vídeo` (16/9). Distâncias usam x multiplicado por `aspect`, para medir em unidades de altura.

---

### Task 1: Repositório + geometria das mãos

**Files:**
- Create: `package.json`, `.gitignore`, `README.md` (curto), `js/gestures/geometry.js`, `tests/geometry.test.js`, `tests/fixtures.js`

**Interfaces:**
- Produces (`geometry.js`):
  - `palmCenter(hand) -> {x,y}`: média dos pontos 0,5,9,13,17
  - `handScale(hand, aspect) -> number`: distância 0→9
  - `dist(a, b, aspect) -> number`
  - `isOpen(hand) -> boolean`: ≥ 3 dos dedos (8/6, 12/10, 16/14, 20/18) com a ponta mais longe do pulso que a junta do meio
  - `palmNormal(hand, aspect) -> {x,y,z}` unitário: produto vetorial de (5−0) × (17−0) em 3D, com o sinal ajustado por `handedness` para apontar para fora da palma
  - `dedupe(hands, aspect) -> Hand[]`: remove a segunda mão se as palmas estiverem a < 0,5 × escala
- `tests/fixtures.js`: `openHand({cx, cy, k, side})` e `fist({...})` geram `Hand` sintéticas (molde de mão aberta com dedos para cima)

- [ ] **Step 1:** `git init`; `package.json` com `"type":"module"`, script `"test": "node --test tests/"`, devDependency `playwright-core`.
- [ ] **Step 2: Testes que falham** em `tests/geometry.test.js`:
  - `isOpen(openHand(...)) === true` e `isOpen(fist(...)) === false`
  - `handScale(openHand({k:.1}), 16/9)` ≈ 0,1 (±1e-6)
  - `dedupe([h, h], 16/9).length === 1` e `dedupe([esq, dir], 16/9).length === 2` com as palmas a 2 × escala
  - `palmNormal` de mão aberta com z = 0 aponta para |z| ≈ 1
- [ ] **Step 3:** `npm test` → FAIL (módulo não existe).
- [ ] **Step 4:** Implementar `geometry.js`.
- [ ] **Step 5:** `npm test` → PASS.
- [ ] **Step 6:** Commit `feat: geometria das mãos`. Criar `DaviCarravieri/poderes-na-mao` (privado; o Davi muda para público) e fazer push.

### Task 2: Etapa 1: câmera, raio-x e painel (push + Pages)

**Files:**
- Create: `index.html`, `css/style.css`, `js/main.js`, `js/vision/hands.js`, `js/render/stage.js`, `js/render/skeleton.js`, `js/ui/panel.js`, `tools/smoke.mjs`

**Interfaces:**
- Consumes: `geometry.js` (`dedupe`)
- Produces:
  - `hands.js`: `async createHands() -> { detect(video, nowMs) -> Hand[] }`, com GPU e fallback para CPU, 2 mãos, modo VIDEO, confiança 0,5. Faz o espelhamento.
  - `stage.js`: `createStage(canvas, video) -> { scene, camera, toScene({x,y}) -> THREE.Vector3, setQuality('alta'|'media'|'leve'), setBackground(texture|null), setMask(texture|null), setVanish(0..1), render(dt) }`. Câmera ortográfica com o mundo em 0..1 de altura, vídeo em "cover" 16:9 e composer com `UnrealBloomPass` (alta: resolução cheia; media: meia; leve: sem bloom).
  - `skeleton.js`: `createSkeleton(stage) -> { update(hands: Hand[]), setVisible(bool) }`: linhas brancas translúcidas e pontos na cor de destaque, 21 pontos por mão.
  - `panel.js`: `createPanel(el) -> { update({fps, hands, gesture, confidence, blast, charge}) }`
  - `main.js`: tela inicial com o botão "Ligar a câmera", erros (`NotAllowedError` → "Câmera bloqueada: libere no cadeado da barra de endereço"; sem câmera → "Nenhuma webcam encontrada"), laço `requestAnimationFrame` que detecta só quando o `video.currentTime` muda, e teclas `H` (raio-x), `P` (painel) e `Q` (qualidade).
  - `?debug`: `window.__app = { state }`, e `window.__fakeHands`, quando definido, substitui o resultado de `detect`.
- [ ] **Step 1:** `tools/smoke.mjs`: abre a página por um servidor local no Chrome com `--use-fake-device-for-media-stream --use-file-for-fake-video-capture=<arquivo.y4m>`, clica em "Ligar a câmera" e verifica que `__app.state.hands` chega a ≥ 1 em até 15 s, sem `pageerror`. Rodar e ver falhar.
- [ ] **Step 2:** Implementar os arquivos acima.
- [ ] **Step 3:** `node tools/smoke.mjs <video-com-mãos.y4m>` → PASS. Ver a captura de tela: vídeo espelhado, esqueleto em cima das mãos, painel com FPS.
- [ ] **Step 4:** Teste de fumaça com a câmera negada (`--deny-permission-prompts`): a mensagem de bloqueio aparece.
- [ ] **Step 5:** Commit `feat: etapa 1 - camera, raio-x e painel`, push e ativar o Pages (branch `main`, raiz). Avisar o Davi com o link.

### Task 3: Máquina de estados do Energy Blast

**Files:**
- Create: `js/gestures/blast.js`, `tests/blast.test.js`

**Interfaces:**
- Consumes: `geometry.js`
- Produces: `createBlast() -> BlastState`, `stepBlast(state, hands, dt, nowMs, aspect) -> BlastState`, `forceFire(state) -> BlastState`
  - `BlastState = { phase:'idle'|'charging'|'charged'|'firing', charge:0..1, origin:{x,y}|null, aim:{x,y,z}, lostMs:number, scaleHist:Array<{t,s}> }`
- Regras (valores fixos):
  - juntas = 2 mãos após `dedupe`, ambas com `isOpen`, distância das palmas < 2,4 × escala média
  - carga: +dt/1,5 quando juntas, −dt/1,1 quando não; `charging` se 0 < carga < 1, `charged` se = 1
  - soltar: carga ≥ 0,7, juntas e escala atual / menor escala dos últimos 650 ms ≥ 1,22 → `firing`, com a carga zerada
  - durante `firing`: `origin` = meio das palmas (ou a palma da única mão), `aim` = média de `palmNormal` suavizada (lerp 0,25 por quadro)
  - fim do `firing`: todas as palmas com y ≥ 0,85 OU nenhuma mão por > 300 ms → `idle`
  - `forceFire`: só dispara se a carga ≥ 0,3
- [ ] **Step 1: Testes que falham** (`tests/blast.test.js`, com as fixtures):
  - `carrega_com_duas_maos_juntas`: 1,6 s de quadros juntos → `phase === 'charged'`
  - `aceno_nao_carrega`: 3 s com uma mão aberta se mexendo → `charge === 0`
  - `soltar_dispara`: carregada e a escala sobe 30% em 300 ms → `'firing'`
  - `raio_continua_com_oclusao`: em `firing`, 200 ms sem mãos → continua `'firing'`; 400 ms → `'idle'`
  - `abaixar_para`: em `firing`, palmas com y = 0,9 → `'idle'`
  - `mira_segue_maos`: em `firing`, normal das palmas para a direita → `aim.x > 0,5` após 20 quadros
- [ ] **Step 2:** `npm test` → FAIL. **Step 3:** Implementar. **Step 4:** `npm test` → PASS. **Step 5:** Commit `feat: logica do energy blast`.

### Task 4: Etapa 2: efeito do raio (push)

**Files:**
- Create: `js/render/beam.js`
- Modify: `js/main.js`, `js/ui/panel.js`, `tools/smoke.mjs`

**Interfaces:**
- Consumes: `stepBlast`/`forceFire`, `stage.toScene`
- Produces: `createBeam(stage) -> { update(blastState, dt, nowMs) }`
  - carga: esfera de energia no ponto de origem com raio 0,02 + 0,08 × carga (em altura de tela), shader de ruído pulsando, faíscas sugadas para dentro
  - disparo: feixe com núcleo branco e halo na cor de destaque (#38c8ff), largura 0,12 de altura de tela, com textura de ruído rolando, indo de `origin` até a borda da tela na direção `aim.xy`. Quando |aim.z| > 0,8 (apontando para a câmera), vira um clarão frontal com anéis que se expandem. Tremor de câmera de 0,6% no início.
  - som com Web Audio (zumbido que sobe com a carga, estrondo no disparo, chiado contínuo enquanto dispara), ligado depois do clique em "Ligar a câmera"
- [ ] **Step 1:** Estender `tools/smoke.mjs` com `--blast`: injeta `__fakeHands` (duas mãos abertas juntas por 2 s, depois a escala cresce 30%) e verifica que `__app.state.blast.phase` passa por `'charged'` → `'firing'`; depois as mãos descem para y = 0,9 → `'idle'`. Rodar → FAIL.
- [ ] **Step 2:** Implementar o `beam.js` e ligar no `main.js` (tecla espaço = `forceFire`). Painel mostra a fase e a carga.
- [ ] **Step 3:** `node tools/smoke.mjs --blast` → PASS; capturas de tela da carga e do disparo, conferidas a olho.
- [ ] **Step 4:** Commit `feat: etapa 2 - energy blast`, push, link para o Davi testar.

### Task 5: Etapa 3: fundo, sumiço e fumaça (push)

**Files:**
- Create: `js/gestures/vanish.js`, `tests/vanish.test.js`, `js/vision/segmenter.js`, `js/render/smoke.js`
- Modify: `js/render/stage.js` (shader de composição), `js/main.js`, `index.html` (botão "Gravar fundo")

**Interfaces:**
- Produces:
  - `vanishAt(tSec) -> { amount:0..1, burst:boolean }`: fumaça em t = 0; `amount` sobe de 0 a 1 entre 0,35 e 0,65 s; segura até 3,65 s; nova fumaça em 3,65 s; desce até 0 em 3,95 s; termina em 4,6 s
  - `segmenter.js`: `async createSegmenter() -> { mask(video, nowMs) -> THREE.Texture }` (selfie_segmenter, máscara de confiança, roda só depois de gravar o fundo, em quadros alternados)
  - `stage`: shader `cor = mix(video, fundo, mascara * vanish)`, com a borda da máscara suavizada
  - `smoke.js`: `createSmoke(stage) -> { burst({x,y}, size) , update(dt) }`: ~300 partículas com textura de ruído macia, cinza-claro, subindo e se abrindo, opacidade sumindo em 1,6 s
  - "Gravar fundo": contagem de 3 s na tela ("Saia da frente da câmera"), copia o quadro atual para uma textura e mostra "Pode voltar"
  - enquanto `amount > 0`: esqueleto escondido e blast pausado
- [ ] **Step 1: Testes que falham** em `tests/vanish.test.js`: `vanishAt(0).burst === true`; `vanishAt(1).amount === 1`; `vanishAt(3.7).burst === true`; `vanishAt(5).amount === 0`.
- [ ] **Step 2:** `npm test` → FAIL. **Step 3:** Implementar `vanish.js`. **Step 4:** `npm test` → PASS.
- [ ] **Step 5:** Implementar o segmentador, o shader, a fumaça e o botão; tecla `V` dispara o sumiço nesta etapa. Sem fundo gravado: só a fumaça, com o aviso "Grave o fundo primeiro".
- [ ] **Step 6:** `tools/smoke.mjs --vanish`: grava o fundo e aperta `V`; verifica que `state.vanish.amount` chega a 1 e volta a 0, sem erro. Também aperta `V` sem fundo e verifica o aviso. PASS.
- [ ] **Step 7:** Commit `feat: etapa 3 - sumico com fumaca`, push, link.

### Task 6: Etapa 4: selo treinável (push)

**Files:**
- Create: `js/gestures/seal.js`, `tests/seal.test.js`, `js/ui/train.js`, `assets/seal-model.json` (começa com `{"samples":[]}`)
- Modify: `js/main.js`, `index.html` (menu "Treinar selo")

**Interfaces:**
- Produces (`seal.js`):
  - `features(hands, aspect) -> number[] | null`: mãos ordenadas por x; pontos (x,y) relativos ao pulso da 1ª mão, divididos pela escala dela; se só houver uma mão, a segunda vira zeros; último valor = 1 se há duas mãos, senão 0. Tamanho 85. `null` se não houver mão.
  - `createModel() -> {samples:[]}`, `addSample(model, hands, aspect, label:'seal'|'other')`, `predict(model, hands, aspect, k=5) -> {label, confidence}` (distância euclidiana, voto por maioria, confiança = votos/k; com < 20 amostras de alguma classe → `{label:'other', confidence:0}`), `toJSON(model)`, `fromJSON(json)`
  - disparo: `seal` com confiança ≥ 0,8 por ≥ 0,4 s → `vanishAt` começa; nova detecção só depois que o sumiço termina
  - `train.js`: tela com "Gravar SELO (5 s)", "Gravar OUTROS (5 s)", contador de amostras, "Testar" (mostra o rótulo e a confiança ao vivo), "Exportar JSON" (texto para copiar); modelo salvo em `localStorage['seal-model']`, que tem prioridade sobre `assets/seal-model.json`
- [ ] **Step 1: Testes que falham** em `tests/seal.test.js`: `features([]) === null`; `features([umaMao]).length === 85` e termina em 0; um modelo com 25 amostras de cada classe (fixtures: selo = duas mãos sobrepostas com 2 dedos para cima; outros = mãos abertas separadas) classifica uma amostra nova de selo como `'seal'` com confiança ≥ 0,8; um modelo com 5 amostras → confiança 0; `fromJSON(toJSON(m))` dá a mesma previsão.
- [ ] **Step 2:** `npm test` → FAIL. **Step 3:** Implementar. **Step 4:** `npm test` → PASS.
- [ ] **Step 5:** Ligar a tela de treino e o disparo no `main.js`; o painel mostra o gesto e a confiança.
- [ ] **Step 6:** Commit `feat: etapa 4 - selo treinavel`, push. O Davi treina com as mãos dele, exporta o JSON e eu salvo em `assets/seal-model.json` (commit `chore: modelo padrao do selo`).

### Task 7: Etapa 5: acabamento (push)

**Files:**
- Modify: `index.html` (seção "Como funciona"), `README.md`, `js/main.js` (qualidade automática), `css/style.css`

- [ ] **Step 1:** Qualidade automática: se o FPS médio ficar < 25 por 3 s, cai um nível (alta → media → leve) e mostra um aviso discreto. Testar no smoke forçando um FPS baixo (`__app.forceFps = 15`) → a qualidade cai para `media`.
- [ ] **Step 2:** Seção "Como funciona" abaixo do palco: diagrama câmera → MediaPipe (21 pontos, máscara da pessoa) → regras e classificador → Three.js. Um parágrafo por poder explicando o gesto e a lógica.
- [ ] **Step 3:** README: o que é, link da demo, como rodar localmente (`npx serve` ou qualquer servidor estático), como treinar o selo, tecnologias.
- [ ] **Step 4:** `npm test` e `node tools/smoke.mjs` (todas as flags) → PASS.
- [ ] **Step 5:** Commit `feat: etapa 5 - acabamento`, push.
- [ ] **Step 6:** Card no portfólio (`DaviCarravieri/portfolio`): só com o ok explícito do Davi, num branch e PR separados.

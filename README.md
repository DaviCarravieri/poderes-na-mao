# Visão computacional

**Experimente a visão computacional na prática!** A câmera rastreia suas mãos com IA, direto no navegador, e os gestos viram ações na tela. Funciona no PC e no celular, sem instalar nada. Código aberto (MIT): baixe, rode no seu computador e mude do jeito que quiser.

**Site:** https://davicarravieri.github.io/poderes-na-mao/ (Chrome ou Edge no PC, Chrome no Android; iPhone funciona como "melhor esforço")

## Modelos

- **Kamehameha**: junte as mãos em concha para carregar; abra as mãos ou empurre para a frente para disparar. O raio vai para onde seus braços apontam e para quando você abaixa as mãos. No mesmo modelo mora o **selo da fumaça**: grave o fundo, treine o selo e faça o gesto para sumir da imagem por 3 s.
- **Cordas**: pinça (polegar + indicador) com as duas mãos, afaste e solte: nasce uma corda. Passe o dedo por ela para tocar. A nota vem do comprimento (escala pentatônica, sempre afinada). Junte as 5 pontas dos dedos e segure 1 s (uma bolinha enche); depois abra a mão para abrir a **roda de efeitos** (Eletrônico, Berimbau, Piano, Kalimba, Violão, Pad): aponte com a palma e junte os dedos para escolher. O botão **Limpar tudo** apaga com um clique ou com o dedo parado em cima por 1 s.
- **Quadrado**: duas pinças desenham um retângulo; dentro dele a imagem fica em negativo, e as cores giram conforme ele cresce. Solte e ele fica na tela, e dá para empurrar com os dedos.

Com uma mão só (celular na outra mão): pinça, arrasta e solta.

Teclas: `H` raio-x · `P` painel · `Q` qualidade · `R` gravar diagnóstico · `C` limpar (Cordas/Quadrado) · `V` sumir · `T` treinar selo · `espaço` dispara (Kamehameha).

## Como funciona

| Etapa | O quê |
|---|---|
| Câmera | `getUserMedia`: 1280×720 no PC, câmera em pé no celular |
| Mãos | MediaPipe `HandLandmarker`: 21 pontos 3D por mão, até 2 mãos |
| Corpo | MediaPipe `PoseLandmarker` (só durante o disparo): ombros para mirar o raio |
| Pessoa | MediaPipe `ImageSegmenter` (selfie): recorte para o sumiço |
| Gestos | `js/gestures/`: regras de geometria (pinça com histerese, concha, roda) e k-NN do selo, todas com testes |
| Efeitos | Three.js: shaders (raio, negativo, fumaça), tubos das cordas, bloom |
| Som | Web Audio: os 6 timbres são sintetizados, sem arquivos de áudio |

Tudo roda no navegador. Nenhuma imagem sai do aparelho.

## Rodar localmente

Qualquer servidor estático serve:

```
npx serve .
# ou
python -m http.server 3000
```

Abra `http://localhost:3000`. A câmera só funciona em `localhost` ou HTTPS, por isso abrir o `index.html` direto (file://) não liga a câmera.

## Criar um modelo novo

Cada modelo é um arquivo em `js/modes/` com esta forma:

```js
export function createMeuModo({ state, $ }) {
  return {
    id: 'meu', name: 'Meu modelo',
    enter(ctx) {},            // ctx = { stage, video, ac, out, toast, bar }
    update(frame) {},         // frame = { view: mãos, dt, now, aspect, newFrame, video }
    exit() {},                // limpe o que desenhou e silencie o som
    panel: () => ({ rows: [['Algo', 'valor']] }),
  };
}
```

1. Copie `js/modes/quadrado.js` (o mais curto) e mude.
2. Registre em `js/main.js`, na lista do `createModeSwitcher`.
3. Coloque a lógica do gesto em `js/gestures/` como função pura e teste em `tests/`.

## Testes

```
npm install
npm test                                   # lógica dos gestos (node:test)
node tools/smoke.mjs --blast --modes --cordas --wheel --quadrado   # Chrome com webcam falsa
node tools/smoke.mjs --mobile              # celular em pé (Pixel 7)
```

O teste de fumaça usa um vídeo `.y4m` como webcam (`--video arquivo.y4m`) e injeta mãos simuladas quando a página abre com `?debug`.

## Tecnologias e créditos

JavaScript puro (ES modules, sem build) · [Three.js](https://threejs.org) 0.170 · [MediaPipe Tasks Vision](https://ai.google.dev/edge/mediapipe) 0.10.14 · Web Audio.
Feito por Davi Carravieri. Licença MIT.

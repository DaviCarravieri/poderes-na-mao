# Poderes na mão

Visão computacional no navegador: a webcam rastreia suas mãos e os gestos soltam poderes na tela.

**Demo:** https://davicarravieri.github.io/poderes-na-mao/ (Chrome ou Edge, com webcam)

## Poderes

- **Energy Blast**: junte as mãos abertas (a concha) para carregar; abra as mãos ou empurre para a frente para disparar. O raio vai para onde seus braços apontam (ombros pelo PoseLandmarker) e para quando você abaixa as mãos.
- **Selo da fumaça**: faça o selo (indicador e médio da mão direita para cima, seguros pela mão esquerda). Sobe uma fumaça e você some da imagem. Depois de 3 s, você volta.

## Como usar

1. Clique em **Ligar a câmera** e permita o acesso.
2. Para sumir de verdade: deixe o notebook parado, clique em **Gravar fundo** e saia do quadro por 3 s.
3. Para o selo: **Treinar selo** → grave 5 s fazendo o selo e 5 s fazendo outros gestos.

Teclas: `H` raio-x · `P` painel · `Q` qualidade · `V` sumir · `T` treinar · `espaço` dispara (com carga).

## Como funciona

| Etapa | O quê |
|---|---|
| Câmera | `getUserMedia`, 1280×720 |
| Mãos | MediaPipe `HandLandmarker`: 21 pontos 3D por mão, até 2 mãos |
| Pessoa | MediaPipe `ImageSegmenter` (selfie): máscara para recortar a pessoa |
| Gestos | `js/gestures/`: máquina de estados do raio (geometria das palmas) e k-NN do selo |
| Efeitos | Three.js: shaders do raio e da fumaça, composição do sumiço, bloom |

Tudo roda no navegador. Nenhuma imagem sai do computador.

## Rodar localmente

Qualquer servidor estático serve. Por exemplo:

```
npx serve .
```

Abra `http://localhost:3000`. A câmera exige `localhost` ou HTTPS.

## Testes

```
npm install
npm test                         # lógica dos gestos (node:test)
node tools/smoke.mjs --blast --vanish --train --quality   # Chrome com webcam falsa
```

O teste de fumaça usa um vídeo `.y4m` como webcam (`--video arquivo.y4m`) e injeta mãos simuladas quando abre com `?debug`.

## Tecnologias

JavaScript puro (ES modules, sem build) · Three.js 0.170 · MediaPipe Tasks Vision 0.10.14 · Web Audio

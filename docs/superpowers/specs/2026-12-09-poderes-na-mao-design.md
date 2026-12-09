# Poderes na mão: design

Data: 2026-12-09 · Autor do pedido: Davi · Status: respostas do Davi incorporadas; aguardando aprovação

## Intenção e porquê

Davi quer um projeto de portfólio que faça quem vê pensar "que projeto criativo e legal" e, logo em seguida, perceber que ele é um dev que entende de IA e visão computacional. É uma página web: a pessoa liga a webcam, e os gestos das mãos soltam poderes na tela. Ela tem que ter efeitos bonitos e também mostrar como funciona por dentro, em equilíbrio.

O primeiro uso é gravar vídeos. O vídeo 1 vai para o portfólio: sem fala, rápido, Davi acena, solta um raio de energia e faz um selo de mão que o faz sumir numa fumaça. Outros vídeos virão depois.

## O vídeo 1 (referência de comportamento)

1. Davi aparece e acena. Sempre que uma mão aparece, a tela mostra o rastreio dela: os 21 pontos e as linhas do esqueleto, no estilo "raio-x".
2. **Energy blast:** ele junta as mãos, uma bola de energia carrega entre elas, e ele "solta". Sai um raio laser, que continua saindo **enquanto as mãos ficarem levantadas** e para quando ele abaixa as mãos.
3. **Selo da fumaça:** a mão direita fica com indicador e médio esticados para cima, e a mão esquerda segura esses dois dedos (foto de referência no pedido). Sobe uma fumaça e **Davi desaparece**: no lugar dele aparece o fundo vazio. Cerca de 3 s depois ele reaparece com outra fumaça.

## Metas

- Rodar só no navegador (Chrome ou Edge) do notebook do trabalho, abrindo por link, sem instalar nada.
- Rastreio de mãos visível e bonito o tempo todo (modo raio-x, que pode ser desligado).
- Dois poderes: energy blast e selo da fumaça (sumir e reaparecer).
- Painel "por dentro": FPS, número de mãos, gesto reconhecido com a confiança, estado de cada poder e barra de carga. Uma seção curta explicando o fluxo câmera → modelo de mãos → reconhecimento do gesto → efeito.
- Fluidez: o Davi grava a tela por conta própria, então a página só precisa rodar liso. Não tem botão de gravar.
- Enquadramento 16:9 (paisagem).
- Qualidade visual alta: Three.js (WebGL) com brilho real (bloom).
- Entrega por etapas: cada etapa sobe para o GitHub e funciona sozinha, para Davi poder continuar em casa.

## Não-metas (agora)

- Mais de dois poderes, efeitos sonoros elaborados, versão para celular, multiplayer, salvar no servidor.
- Rodar em Python ou como app instalado.

## Anti-metas (falhou mesmo funcionando)

- Travar ou ficar com atraso visível no notebook: abaixo de ~25 FPS o vídeo fica feio.
- Disparar sozinho: acenar não pode soltar o raio, e o selo não pode disparar por engano.
- Usar nomes, logos ou personagens de Dragon Ball ou Naruto na página pública. Os nomes são genéricos ("Energy Blast", "Selo da fumaça").
- Precisar instalar algo no notebook do trabalho.

## Restrições

- Notebook do trabalho: webcam, Chrome ou Edge, GPU desconhecida (talvez integrada). Por isso precisa de um seletor de qualidade.
- Câmera exige HTTPS: GitHub Pages serve. As páginas de artifact do claude.ai bloqueiam a câmera.
- Davi desenvolve no PC (C:\Projeto, VS Code) e testa no notebook pelo GitHub Pages.
- O sumiço depende de uma foto do fundo vazio e de câmera parada.
- Selo com mãos encaixadas: o modelo de mãos costuma perder uma das mãos quando uma tapa a outra.

## Abordagens consideradas

| | Como | Troca | Decisão |
|---|---|---|---|
| 1 | JS puro, efeitos em canvas 2D | Mais simples e rápido de fazer (hoje), visual bom mas sem brilho de cinema | Não escolhida |
| 2 | JS + Three.js (WebGL, shaders, bloom) | Visual muito melhor, mais código, mais tempo | **Escolhida pelo Davi** (qualidade) |
| 3 | Python + OpenCV | Não roda no notebook sem instalar | Descartada |

## Como vai ser feito (decidido)

- **Sem etapa de build:** `index.html` + módulos ES, com bibliotecas por CDN usando import map e versões fixas (Three.js e `@mediapipe/tasks-vision`). Davi abre e entende no VS Code e o GitHub Pages serve direto.
- **Visão computacional:** MediaPipe Tasks Vision no navegador:
  - `HandLandmarker` (2 mãos, modo vídeo, GPU com fallback para CPU);
  - `ImageSegmenter` (segmentador de pessoa/selfie) para recortar o Davi no sumiço.
- **Render:** cena Three.js com câmera ortográfica; o vídeo espelhado é uma textura de fundo. O sumiço é feito num shader que mistura vídeo, foto do fundo e máscara da pessoa. Bloom via pós-processamento.
- **Energy blast (máquina de estados):** parado → carregando (duas mãos abertas, palmas próximas, ~1,5 s) → disparando (no "soltar": empurrar as mãos para a frente, que as deixa maiores na imagem). **O raio segue as mãos:** sai do ponto entre as palmas, na direção para onde elas apontam, e acompanha o movimento quando Davi mira. Apontando para a câmera, vira um clarão de frente; apontando de lado, cruza a tela → para quando as mãos abaixam (descem abaixo de uma linha na parte de baixo da tela ou saem do quadro por mais de ~0,3 s). Atalho de teclado para disparar, útil em testes.
- **Selo da fumaça:** classificador treinado pelo próprio Davi na página. Uma tela "Treinar selo" grava amostras de "selo" e de "não é selo", e o classificador é um k-vizinhos sobre os pontos das mãos normalizados, aceitando 1 ou 2 mãos detectadas. O modelo treinado fica salvo no navegador e pode ser exportado para um arquivo JSON incluído no repositório como padrão. Para disparar, o selo precisa se manter por ~0,4 s.
- **Fundo:** botão "Gravar fundo" com contagem de 3 s; Davi sai do quadro e a página guarda a foto.
- **Repositório:** novo, `poderes-na-mao`, no GitHub do Davi, com GitHub Pages. Card no portfólio apontando para ele (última etapa, só com o ok do Davi).

## Etapas (cada uma vai para o GitHub funcionando)

1. **Base + raio-x:** página, câmera, rastreio das duas mãos desenhado em Three.js, painel "por dentro" (FPS, mãos, confiança), seletor de qualidade. Publicada no Pages.
2. **Energy blast:** carga, soltar, raio contínuo até abaixar as mãos, bloom, som simples.
3. **Fundo + sumiço:** gravar fundo, segmentação da pessoa, fumaça, sumir e reaparecer (disparado por tecla nesta etapa).
4. **Selo:** tela de treino, classificador, selo dispara o sumiço.
5. **Acabamento:** seção "como funciona", README, ajuste de desempenho e card no portfólio.

## Decisões do Claude (Davi pode corrigir)

- **Página pública para visitantes testarem**, não só ferramenta de gravação. Vem um modelo de selo padrão, treinado pelo Davi e salvo em JSON no repositório. Se não reconhecer a mão do visitante, ele pode treinar o próprio selo na tela de treino, que fica num menu discreto.
- **Painel "por dentro" compacto** num canto da tela, para aparecer quando o Davi gravar a tela. Pode ser escondido, assim como o raio-x.
- **Enquanto Davi está sumido**, o esqueleto e os poderes ficam pausados até ele reaparecer, para não aparecer uma mão flutuando sobre o fundo vazio.
- **Repositório:** o Claude cria `DaviCarravieri/poderes-na-mao` e faz o push de cada etapa. Só dá para criar o repositório como privado, então o Davi precisa torná-lo público (Settings → Danger zone → Change visibility) para o GitHub Pages grátis funcionar. Uma cópia fica em C:\Projeto no PC dele. O portfólio é `DaviCarravieri/portfolio` (davicarravieri.github.io/portfolio), e o card entra lá na etapa 5, com o ok do Davi.

## Fica a cargo de quem constrói

Formas exatas dos shaders, paleta (energia azul-ciano como padrão), números finos dos limiares (afinados testando), estrutura de arquivos, textos da interface (em português).

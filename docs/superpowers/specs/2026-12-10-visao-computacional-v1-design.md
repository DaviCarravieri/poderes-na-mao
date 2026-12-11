# Visão computacional (v1) — design

Data: 2026-12-10 · Autor: Davi (decisões) + Claude (calls marcados como **[call do Claude]**)
Repositório: `DaviCarravieri/poderes-na-mao` (forma A: o repositório atual cresce e vira o site; o Davi renomeia no GitHub quando quiser).

## Intenção e porquê

O "Poderes na mão" vira um site aberto: **"Visão computacional"**. Qualquer pessoa abre no PC ou no celular, liga a câmera e brinca com gestos que viram ações na tela. Ele também serve para dois públicos ao mesmo tempo:
- **Quem abre o site** (inclusive pelo celular) precisa entender em segundos e se divertir. A frase de entrada é "Experimente a visão computacional na prática!".
- **Quem vê o portfólio do Davi** precisa sair pensando "projeto criativo e legal, esse dev entende de IA e visão computacional". O painel "Por dentro" e a seção "Como funciona" continuam.

Por ser open source, qualquer um pode baixar, rodar no próprio PC e editar. O código precisa ser fácil de entender e de estender: um modelo novo é uma pasta nova.

Inspiração: Teachable Machine (Google). A parte de "ensinar gestos" é a v2.

## Metas da v1
1. Tela de entrada com "Experimente a visão computacional na prática!" e o botão para ligar a câmera.
2. Ao entrar, o modelo padrão é o **Energy Blast**, que já funciona hoje.
3. Uma barra no topo com **Modelos** e **Treinar**.
4. **Modelos** troca entre três modos: Energy Blast, Cordas e Quadrado.
5. Funciona no celular, pela câmera frontal, no GitHub Pages com HTTPS.
6. Open source: licença MIT, README explicando como rodar localmente e como criar um modelo novo.

## Fora da v1 (não-metas)
- **Treinar** (v2): repetir o gesto 3 vezes e escolher itens para a mão, a cabeça e o ambiente, depois o minijogo, com até 2 gestos. Na v1 o botão aparece desabilitado com a dica "em breve".
- **Desenhar + barra que varre** (4º modelo, depois): linhas desenhadas no ar, uma barra vertical que toca a nota pela altura. É o vídeo do stereo.drift.
- O seletor de modelos não tem animação elaborada.

## Anti-metas (falha mesmo que "funcione")
- Copiar arte, logo ou áudio oficial de outras marcas. (Os nomes, como Kamehameha, Naruto, Lula Molusco e sabre de luz, o Davi decidiu usar: só em texto, com desenhos próprios.)
- Chamar o classificador de "LLM".
- Ficar com cara de template de IA. O visual segue o estilo dev/Windows 7 que já está no site.
- Travar o celular. Se o FPS cair, a qualidade baixa sozinha (o mecanismo já existe).

## Restrições
- Só navegador, sem build e sem servidor: import map + CDN, como hoje. Para rodar localmente basta um servidor estático qualquer, porque a câmera exige localhost ou HTTPS.
- MediaPipe Tasks Vision 0.10.14 e Three.js 0.170.0, que já estão em uso.
- Os sons são gerados com Web Audio, sem arquivos de áudio.
- Lógica de gesto em módulos puros testados com `node --test`. Teste no navegador com `tools/smoke.mjs`.

## Abordagens consideradas
- **A) Crescer o repositório atual (escolhida pelo Davi).** Câmera, rastreio, palco Three.js e efeitos ficam compartilhados, e cada modelo é um módulo. Aproveita os 71 testes.
- **B) Repositório novo copiando o motor.** Começa limpo, mas cria duas cópias do mesmo código. Descartada.

## Como fica (o que o Davi decidiu)

### Telas
```
[Tela de entrada]
  Experimente a visão computacional na prática!
  (dicas curtas + botão "Ligar a câmera")
        │
        ▼
[Palco] ── topo: [Modelos ▾] [Treinar (em breve)]      painel "Por dentro" (canto)
          │
          └─ modelo ativo: Energy Blast (padrão) | Cordas | Quadrado
```

### Modelo 1 — Energy Blast (já existe)
Junte as mãos em concha para carregar. Abrir as mãos ou empurrar solta o raio, que vai para onde os braços apontam e para quando você abaixa as mãos.
**[call do Claude]** O selo da fumaça, o "Gravar fundo" e o "Treinar selo" ficam dentro desse modelo, junto com os botões de baixo, porque são poderes do mesmo modo. Quando a v2 chegar, o "Treinar selo" vira um caso do Treinar geral.

### Modelo 2 — Cordas
- **Criar corda:** pinça (polegar + indicador) com as duas mãos. Afastar as mãos estica uma corda entre as duas pinças, e soltar as pinças deixa a corda presa na tela.
- **Tocar:** a ponta do indicador cruzando a corda toca uma nota.
- **Nota:** vem do comprimento da corda, presa numa escala pentatônica, então sempre soa bem. Corda mais longa dá nota mais grave, como num instrumento de verdade.
- **Efeito (timbre):** são 6, iguais aos do vídeo: Saw, Bell, Marimba, Bass, Strings e Piano.
- **Roda de efeitos:**
  - junte as pontas dos 5 dedos de uma mão e abra: a roda abre junto, centrada na mão;
  - mover a palma aponta o setor, como uma seta;
  - juntar os 5 dedos de novo escolhe e fecha.
- **[call do Claude]** Cada corda nova usa o efeito escolhido na hora em que foi criada, com uma cor por efeito, como no vídeo, onde cada traço tem a sua cor.
- **[call do Claude]** São no máximo 6 cordas: a 7ª apaga a mais antiga. Uma tecla ou botão "Limpar" apaga todas.

### Modelo 3 — Quadrado
- Pinça nas duas mãos: uma fica no canto de baixo à direita e a outra puxa o canto de cima à esquerda, desenhando um retângulo.
- Dentro do retângulo a imagem da câmera fica em negativo. Conforme ele cresce, as cores continuam invertidas mas mudam de tom.
- Soltar as pinças deixa o quadrado solto na tela, e ele pode ser empurrado com as mãos.
- **[call do Claude]** O quadrado solto anda com a velocidade que recebeu, perde velocidade aos poucos e quica nas bordas da tela. Um empurrão é a ponta de um dedo entrando nele em movimento. Podem existir até 4 soltos, e o 5º apaga o mais antigo.

## O que fica para quem constrói
- Arquitetura dos modos: cada modelo implementa `{ id, nome, enter(ctx), update(view, dt, now), exit() }` e recebe o contexto compartilhado (palco, rastreio, sons, painel).
- Detecção de pinça e de "5 dedos juntos" com tolerância a tremor (histerese), em módulos puros com testes.
- Síntese dos 6 timbres no Web Audio, por exemplo FM para Bell, decaimento curto para Marimba, dente de serra com filtro para Saw e Strings.
- Shader de negativo com troca de tom dentro de retângulos, no palco.
- Layout no celular em pé: o vídeo continua 16:9 com "cover", e a barra do topo e o painel ficam compactos.
- O rastreio de corpo (PoseLandmarker) só existe no Energy Blast.

## Respostas da revisão do design
- **Referência visual e sonora (vídeo do stereo.drift, visto em quadros, sem som):** as linhas são tubos com brilho e cada timbre tem uma cor (Piano rosa, Bell azul, Marimba dourado, Saw verde-limão, Strings laranja, Bass vermelho). A meta é ter **6 timbres claramente diferentes** com essa linguagem visual, não clonar o som. **[call do Claude]** A corda vibra (ondula e brilha) quando é tocada.
- **Roda de efeitos:** **[call do Claude]** a roda fica parada onde abriu, e o deslocamento da palma a partir do centro escolhe o setor, como uma seta. Perto do centro não escolhe nada, o que evita trocar de setor com a mão tremendo.
- **Celular em pé:** **[call do Claude]** no celular a página pede a câmera na orientação nativa (em pé) e o palco se adapta à proporção do vídeo. O 16:9 fixo vale só no PC, para gravar o vídeo do portfólio.
- **Navegadores:** **[call do Claude]** Chrome e Edge no PC e Chrome no Android precisam funcionar. Safari no iPhone fica como "melhor esforço": o texto avisa da chave de silencioso, e a câmera só liga com o toque no botão, como já é. O Energy Blast roda no celular; o segmentador só liga durante o sumiço e o modelo de corpo espaça quando o aparelho é lento (isso já existe).
- **Uma mão no celular (decisão do Davi):** duas mãos continua sendo o jeito principal. Com uma mão só, pinça, arrasta e solta cria a corda (do ponto da pinça até onde soltou) ou o quadrado (a diagonal do arrasto). Assim funciona com o celular na mão.

## Entrega por etapas (cada uma com push no main, como antes)
1. Estrutura de modos, tela de entrada, topo com Modelos/Treinar e o Energy Blast como modelo padrão, sem perder nada do que existe.
2. Cordas: pinça, corda, toque, escala e um timbre.
3. Roda de efeitos e os 6 timbres.
4. Quadrado: negativo, tom pelo tamanho, quadrado solto e empurrável.
5. Celular, licença MIT, README e "Como funciona" atualizados.

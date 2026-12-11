# Ajustes do Cordas depois do teste das 00h44 (design curto)

Aprovado pelo Davi em 2026-12-11 00h53 ("aprovado"), com dois pedidos a mais na mesma mensagem: roda com desenho próprio (não cópia do vídeo de referência) e sons novos (eletrônica, berimbau, piano e outros à escolha do Claude), um pouco mais longos.

## Por quê
No teste real (diagnostico-00h44m09s) a roda abriu com a mão fechada e as cordas quase não apareciam na webcam clara e quente dele. Objetivo: o modo Cordas funcionar e aparecer bem na câmera dele para gravar o vídeo do portfólio.

## Causa do bug da roda (replay do JSON)
1. Um único quadro com os 5 dedos juntos já armava a roda.
2. Qualquer mão aberta abria a roda, não a mesma que armou (ex.: 42 s, esquerda junta + direita aberta).

## O que muda
1. **Roda carrega antes de abrir.** Dedos juntos parados por 1 s, com uma bolinha enchendo na ponta dos dedos. Cheia → a MESMA mão (a mais perto de onde carregou) abre em até 1,5 s → roda abre. Soltar antes zera. Fechar continua igual (juntar os dedos escolhe).
2. **Cordas estilo tubo cromado** (como o vídeo do stereo.drift): borda escura, corpo na cor forte do timbre, filete branco de brilho. Mistura normal (não aditiva), para aparecer em fundo claro.
3. **Botão "Limpar tudo"** pequeno no canto de cima. Ponta do indicador parada em cima por 1 s carrega uma bolinha e apaga tudo. Clique/toque também apaga. Vale para Cordas e Quadrado.
4. **Roda com desenho próprio (decisão do Claude):** 6 bolhas de vidro redondas em hexágono em volta da mão, cada uma com a cor do timbre e um ícone simples; a escolhida cresce e uma linha liga o centro a ela. Nada de pizza escura com setores.
5. **Sons novos (decisão do Claude):** Eletrônico (pluck de sintetizador com filtro), Berimbau (corda metálica com "uóóm" de cabaça e caxixi), Piano, Kalimba, Violão (Karplus-Strong), Pad (sintetizador longo). Caudas mais longas (~1,5 a 3 s).

## Fora
Modo desenhar + barra, Treinar (v2).

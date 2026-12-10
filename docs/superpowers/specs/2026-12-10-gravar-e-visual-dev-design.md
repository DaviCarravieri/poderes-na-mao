# Gravar diagnóstico + visual de dev: design curto

Data: 2026-12-10 · Pedido e aprovação: Davi

## Intenção
O Davi vai testar no notebook e precisa me mostrar o que dá errado. Ele grava um vídeo curto, manda aqui e explica por escrito (eu não ouço áudio). Aproveitando, o site deve perder a "cara de design de IA" e parecer feito por um dev aprendendo: botões quadrados estilo Windows 7.

## Metas
- **Um botão só: "Gravar"** (tecla R). Grava a tela com efeitos e raio-x (sem som) e, ao parar, baixa `diagnostico-HORA.webm` e `diagnostico-HORA.json` com os números de cada quadro (mãos, escala, mão aberta?, distância entre palmas, fase/carga do raio, sumiço, selo, FPS, qualidade). Para sozinho em 60 s. Indicador vermelho com o tempo.
- **Visual Windows 7:** fonte Segoe UI/Tahoma, painéis como janelas (barra de título azul-clara, corpo cinza #f0f0f0, texto preto), botões com gradiente cinza, borda #707070, canto 3px, hover azul-claro. Valores do painel em monoespaçada. Sem títulos com brilho neon. Seção "Como funciona" como página de documentação simples.

## Não-metas
Áudio na gravação, envio automático, mudar os poderes.

## Abordagens
1. **MediaRecorder do canvas + log JSON (escolhida):** o vídeo mostra o que o Davi vê; o JSON dá os números exatos para ajustar os limiares.
2. Só vídeo: eu veria só quadros, sem os números. Descartada.
3. Gravar a tela inteira (getDisplayMedia): pede outra permissão e inclui coisas fora da página. Descartada.

## Decisões
- O painel HTML não aparece no vídeo; os mesmos dados vão no JSON.
- Log com 3 casas decimais; 30 FPS × 60 s ≈ 1 MB.
- Os efeitos (raio, fumaça) mantêm as cores; o visual "Windows 7" vale para a interface.

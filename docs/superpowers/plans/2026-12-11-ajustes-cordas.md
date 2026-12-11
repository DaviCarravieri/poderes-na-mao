# Ajustes do Cordas Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: superpowers:executing-plans.

**Goal:** roda que carrega 1 s, cordas cromadas visíveis, botão Limpar tudo por dedo, roda e sons próprios.
**Spec:** docs/superpowers/specs/2026-12-11-ajustes-cordas-design.md

## Global Constraints
- Nomes de timbre: eletro, berimbau, piano, kalimba, violao, pad (rótulos: Eletrônico, Berimbau, Piano, Kalimba, Violão, Pad).
- WHEEL.holdMs = 1000, WHEEL.readyMs = 1500. DWELL.ms = 1000.

## Review Focus
- Mão fechada/pinça passando pela pose não pode abrir a roda.
- Outra mão aberta não abre a roda carregada por uma mão.
- Dedo passando rápido pelo botão não apaga.
- Timbre antigo salvo em corda/estado (ex.: 'saw') não quebra o play.
- Cordas visíveis em fundo claro (smoke --cordas compara pixel).

### Task 1: roda carrega 1 s (js/gestures/wheel.js, tests/wheel.test.js)
- Testes: segurar_um_segundo_enche_a_bolinha (progress≈.5 em 500 ms), juntar_rapido_nao_abre, outra_mao_aberta_nao_abre, carregada_e_aberta_abre_a_roda, soltar_antes_zera.
- stepWheel devolve state.phase 'charging'|'ready'|'open'|'closed', state.progress 0..1, state.at (ponto da carga).

### Task 2: botão Limpar tudo por dedo (js/gestures/dwell.js, tests/dwell.test.js, cordas/quadrado/main, css, index)
- createDwell(), stepDwell(s, point|null, rect, now) → {state, progress, fired}. Testes: parado_1s_dispara, passar_rapido_nao_dispara, dispara_uma_vez_so.

### Task 3: sons novos (js/audio/instruments.js, tests/instruments.test.js)
- TIMBRES/COLORS/LABELS com os 6; play de timbre desconhecido cai no piano; teste com AudioContext falso conta nós criados e duração ≥1,5 s.

### Task 4: visual (js/render/strings.js cromado, js/render/wheel.js bolhas + bolinha de carga, css)
- Verificação: smoke --cordas --wheel PASS e screenshot olhado.

### Task 5: smoke completo + mobile, push, resumo.

// Cenários do teste de fumaça com mãos falsas injetadas (precisa de ?debug).
import path from 'node:path';

// Instala window.__fakeHands no navegador. mode: 'pair' | 'lower' | 'none'
async function fake(page) {
  await page.evaluate(() => {
    const OPEN = [[0,0],[-.3,-.2],[-.45,-.4],[-.55,-.55],[-.65,-.7],[-.25,-.9],[-.28,-1.3],[-.3,-1.55],[-.32,-1.75],[0,-1],[0,-1.45],[0,-1.7],[0,-1.95],[.22,-.92],[.25,-1.32],[.27,-1.55],[.28,-1.75],[.4,-.8],[.47,-1.1],[.52,-1.28],[.56,-1.45]];
    const A = 16 / 9;
    const hand = (cx, cy, k, side, rot = 0) => ({ handedness: side, score: .97,
      points: OPEN.map(([x, y]) => { const lx = x * (side === 'Left' ? -1 : 1) * k; return { x: cx + lx * Math.cos(rot) / A, y: cy + y * k, z: -lx * Math.sin(rot) }; }) });
    const pair = (cy, k, rot = 0, dx = 0) => [hand(.5 + dx - .6 * k / A, cy, k, 'Left', rot), hand(.5 + dx + .6 * k / A, cy, k, 'Right', rot)];
    window.__sim = { mode: 'pair', growAt: 0 };
    window.__fakeHands = now => {
      const s = window.__sim, st = window.__app.state;
      if (s.mode === 'none') return [];
      if (s.mode === 'lower') return pair(1.05, .13);
      if (st.blast === 'charged' && !s.growAt) s.growAt = now;
      const k = .1 * (1 + (s.growAt ? Math.min(.3, (now - s.growAt) / 400 * .3) : 0));
      return pair(.62, k, s.rot || 0, s.dx || 0);
    };
  });
}

export async function blast(page, waitFor, check, shots) {
  await fake(page);
  let s = await waitFor(s => s.blast === 'charging', 5000);
  await page.waitForTimeout(300);
  await page.screenshot({ path: path.join(shots, 'carga.png') });
  s = await waitFor(s => s.blast === 'firing', 15000);
  check(s.blast === 'firing', 'mãos juntas carregam e o empurrão dispara (fase=' + s.blast + ')');
  await page.waitForTimeout(500);
  await page.screenshot({ path: path.join(shots, 'disparo.png') });
  const front = await waitFor(s => s.blast === 'firing', 100);
  check(front.aim && Math.abs(front.aim.z) > .9, 'empurrar no lugar dispara de frente (aim=' + JSON.stringify(front.aim) + ')');
  // corpo à esquerda da tela, braços esticados para a direita
  await page.evaluate(() => { window.__fakeBody = { shoulders: [{ x: .2, y: .45 }, { x: .3, y: .45 }] }; window.__sim.dx = .25; });
  await page.waitForTimeout(1200);
  const side = await waitFor(s => s.blast === 'firing' && s.aim && s.aim.x > .6, 2000);
  check(side.blast === 'firing' && side.aim.x > .6, 'braços esticados para a direita viram o raio para a direita (aim=' + JSON.stringify(side.aim) + ')');
  await page.screenshot({ path: path.join(shots, 'disparo-lado.png') });
  await page.evaluate(() => { window.__sim.mode = 'lower'; });
  s = await waitFor(s => s.blast === 'idle', 5000);
  check(s.blast === 'idle', 'abaixar as mãos para o raio (fase=' + s.blast + ')');
  await page.evaluate(() => { window.__fakeHands = null; delete window.__fakeBody; });
}

export async function vanish(page, waitFor, check, shots) {
  await page.keyboard.press('v');
  await page.waitForTimeout(400);
  const toast = await page.textContent('#toast');
  check(/fundo primeiro/i.test(toast || ''), 'sumir sem fundo avisa (' + JSON.stringify(toast) + ')');
  await waitFor(s => !s.vanishing, 6000);
  await page.click('#bg');
  let s = await waitFor(s => s.hasBg, 8000);
  check(s.hasBg, 'gravar fundo guarda a foto');
  await page.keyboard.press('v');
  s = await waitFor(s => s.vanish >= 1, 4000);
  check(s.vanish >= 1, 'selo/tecla V faz sumir (vanish=' + s.vanish + ')');
  await page.waitForTimeout(600);
  await page.screenshot({ path: path.join(shots, 'sumido.png') });
  s = await waitFor(s => !s.vanishing && s.vanish === 0, 8000);
  check(!s.vanishing && s.vanish === 0, 'reaparece depois');
}

// inspeção manual: fundo vermelho e sumiço total para ver o recorte
export async function maskRed(page, waitFor, check, shots) {
  await page.click('#bg');
  await waitFor(s => s.hasBg, 8000);
  await page.evaluate(() => { const { stage, THREE } = window.__app; const c = document.createElement('canvas'); c.width = c.height = 4;
    const g = c.getContext('2d'); g.fillStyle = '#f00'; g.fillRect(0, 0, 4, 4); stage.setBackground(new THREE.CanvasTexture(c)); });
  await page.keyboard.press('v');
  await waitFor(s => s.vanish >= 1, 4000);
  await page.waitForTimeout(300);
  await page.screenshot({ path: path.join(shots, 'mascara.png') });
  check(true, 'captura da máscara salva');
}

export async function train(page, waitFor, check, shots) {
  await page.keyboard.press('t');
  check(await page.isVisible('#trainer'), 'tecla T abre o treino');
  await page.click('[data-rec="seal"]');
  await page.waitForTimeout(8500);
  const n = Number(await page.textContent('#t-seal'));
  check(n >= 10, 'gravar SELO por 5 s junta amostras (' + n + '; Chrome de teste roda a ~10 FPS)');
  await page.screenshot({ path: path.join(shots, 'treino.png') });
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('seal-model') || '{"samples":[]}').samples.length);
  check(saved === n, 'modelo salvo no navegador (' + saved + ')');
}

export async function quality(page, waitFor, check) {
  // volta para "alta" (outros cenários podem já ter derrubado a qualidade) e força FPS baixo
  for (let i = 0; i < 3 && (await page.evaluate(() => window.__app.state.quality)) !== 'alta'; i++) await page.keyboard.press('q');
  // sem mãos: o vídeo de teste tem mãos reais que ligam o blast e o rastreio de corpo (lento no Chrome sem GPU)
  await page.evaluate(() => { window.__fakeHands = () => []; window.__app.forceFps = 15; });
  const s = await waitFor(s => s.quality !== 'alta', 8000);
  check(s.quality !== 'alta', 'FPS baixo derruba a qualidade (' + s.quality + ')');
  check(/qualidade/i.test(await page.textContent('#toast') || ''), 'aviso de qualidade aparece');
  await page.evaluate(() => { window.__fakeHands = null; window.__app.forceFps = 0; });
}

export async function rec(page, waitFor, check, shots) {
  const files = [];
  page.on('download', d => files.push(d));
  await page.click('#rec');
  await page.waitForTimeout(2500);
  check(/gravando|\d/i.test(await page.textContent('#rec')), 'botão mostra que está gravando');
  await page.click('#rec');
  const t = Date.now(); while (files.length < 2 && Date.now() - t < 10000) await page.waitForTimeout(200);
  const names = files.map(f => f.suggestedFilename());
  check(names.some(n => /^diagnostico-.*\.(webm|mp4)$/.test(n)), 'baixou o vídeo (' + names.join(', ') + ')');
  const j = files.find(f => /\.json$/.test(f.suggestedFilename()));
  check(!!j, 'baixou o JSON');
  if (j) {
    const p = path.join(shots, j.suggestedFilename()); await j.saveAs(p);
    const data = JSON.parse((await import('node:fs')).readFileSync(p, 'utf8'));
    check(data.frames.length > 5 && data.frames.some(f => f.hands.length), 'JSON tem quadros com mãos (' + data.frames.length + ')');
  }
  const v = files.find(f => /\.(webm|mp4)$/.test(f.suggestedFilename()));
  if (v) await v.saveAs(path.join(shots, v.suggestedFilename()));
}

export async function modes(page, waitFor, check, shots) {
  await page.keyboard.press('v'); // fumaça no ar na hora de trocar: não pode ficar congelada no outro modelo
  const puffs = await page.waitForFunction(() => { let n = 0; window.__app.stage.scene.traverse(o => { if (o.isPoints && o.renderOrder === 20) n = o.geometry.drawRange.count; }); return n > 0; }, null, { timeout: 4000 }).then(() => true, () => false);
  check(puffs, 'tecla V solta fumaça antes de trocar de modelo');
  await page.click('#models-btn');
  const names = await page.$$eval('#models button', bs => bs.map(b => b.textContent));
  check(names.join(',') === 'Kamehameha,Cordas,Quadrado', 'menu Modelos lista os 3 (' + names + ')');
  await page.click('#models button[data-mode="cordas"]');
  let s = await waitFor(s => s.mode === 'cordas', 2000);
  check(s.mode === 'cordas', 'troca para Cordas (' + s.mode + ')');
  check(await page.isHidden('#models'), 'menu fecha depois de escolher');
  check(await page.isHidden('#bg'), 'botões do Kamehameha somem fora dele');
  check(/#cordas$/.test(page.url()), 'endereço guarda o modelo (' + page.url() + ')');
  const left = await page.evaluate(() => { let n = 0; window.__app.stage.scene.traverse(o => { if (o.visible && o.renderOrder >= 10 && (o.isMesh || (o.isPoints && o.geometry.drawRange.count > 0))) n++; }); return n; });
  check(left === 0, 'nada do Kamehameha sobra na tela em Cordas (' + left + ' objetos)');
  await page.screenshot({ path: path.join(shots, 'modelo-cordas.png') });
  await page.click('#models-btn');
  await page.click('#models button[data-mode="blast"]');
  s = await waitFor(s => s.mode === 'blast', 2000);
  check(s.mode === 'blast' && await page.isVisible('#bg'), 'volta para o Kamehameha com os botões');
  check(await page.isDisabled('#train-all'), 'Treinar aparece desabilitado (em breve)');
}

// entra em Cordas do zero (sair e voltar limpa roda e pinça que as mãos do vídeo de teste deixaram)
async function freshCordas(page, waitFor) {
  await page.evaluate(() => { window.__fakeHands = () => []; }); // sem mãos do vídeo enquanto troca
  for (const id of ['blast', 'cordas']) {
    await page.click('#models-btn'); await page.click(`#models button[data-mode="${id}"]`);
    await waitFor(s => s.mode === id, 2000);
  }
}

// Cordas: duas pinças se afastam e soltam (cria a corda), depois um dedo passa por ela (toca)
export async function cordas(page, waitFor, check, shots) {
  await freshCordas(page, waitFor);
  await page.evaluate(() => {
    const OPEN = [[0,0],[-.3,-.2],[-.45,-.4],[-.55,-.55],[-.65,-.7],[-.25,-.9],[-.28,-1.3],[-.3,-1.55],[-.32,-1.75],[0,-1],[0,-1.45],[0,-1.7],[0,-1.95],[.22,-.92],[.25,-1.32],[.27,-1.55],[.28,-1.75],[.4,-.8],[.47,-1.1],[.52,-1.28],[.56,-1.45]];
    const A = 16 / 9, k = .1;
    const hand = (cx, cy, side, gap) => {
      const t = OPEN.map(p => [...p]); if (gap != null) { t[4] = [-.5, -1.1]; t[8] = [-.5 + gap, -1.1]; }
      const f = side === 'Left' ? -1 : 1;
      return { handedness: side, score: .97, points: t.map(([x, y]) => ({ x: cx + x * f * k / A, y: cy + y * k, z: 0 })) };
    };
    const t0 = performance.now();
    window.__fakeHands = now => {
      const t = (now - t0) / 1000;
      if (t < 1.2) { const d = .05 + t / 1.2 * .2; return [hand(.5 - d, .6, 'Left', .1), hand(.5 + d, .6, 'Right', .1)]; }
      if (t < 1.6) return [hand(.25, .6, 'Left', 1.2), hand(.75, .6, 'Right', 1.2)];
      return [hand(.5, .67 + .08 * Math.sin((t - 1.6) * 6), 'Right')];
    };
  });
  await page.keyboard.press('c'); // apaga cordas criadas pelas mãos do vídeo de teste
  let s = await waitFor(s => s.cordas && s.cordas.strings >= 1, 8000);
  check(s.cordas && s.cordas.strings === 1, 'duas pinças criam uma corda (' + JSON.stringify(s.cordas) + ')');
  s = await waitFor(s => s.cordas && s.cordas.plucks >= 1, 8000);
  check(s.cordas && s.cordas.plucks >= 1, 'dedo cruzando a corda toca (' + JSON.stringify(s.cordas) + ')');
  check(s.cordas.strings === 1, 'tocar não cria corda nova (' + s.cordas.strings + ')');
  await page.screenshot({ path: path.join(shots, 'cordas.png') });
  // Limpar tudo: ponta do indicador parada no botão por 1 s
  const tip = await page.evaluate(() => {
    const st = window.__app.stage, b = document.getElementById('clear').getBoundingClientRect(), c = st.canvasRect();
    const mx = (b.left + b.right) / 2 - c.left, my = (b.top + b.bottom) / 2 - c.top;
    let best = null, bd = 1e9; // acha o ponto do vídeo que cai no meio do botão
    for (let x = 0; x <= 1; x += .002) { const d = Math.abs(st.toScreen({ x, y: .5 }).x - mx); if (d < bd) { bd = d; best = x; } }
    let by = null; bd = 1e9;
    for (let y = -.2; y <= 1; y += .002) { const d = Math.abs(st.toScreen({ x: .5, y }).y - my); if (d < bd) { bd = d; by = y; } }
    return { x: best, y: by };
  });
  await page.evaluate(({ x, y }) => {
    const A = 16 / 9, k = .1; // mão de dedo apontado: ponta do indicador (8) no botão, resto mais abaixo
    window.__fakeHands = () => [{ handedness: 'Right', score: .97, points: Array.from({ length: 21 }, (_, i) => i === 8 ? { x, y, z: 0 } : { x: x + .01 * (i % 4) / A, y: y + .12 + .01 * i, z: 0 }) }];
  }, tip);
  await page.waitForTimeout(500);
  const half = await page.evaluate(() => parseFloat(getComputedStyle(document.getElementById('clear')).getPropertyValue('--p')));
  check(half > .2 && half < .9, 'dedo em cima do "Limpar tudo" enche a bolinha (' + half + ')');
  await page.screenshot({ path: path.join(shots, 'limpar-carregando.png') });
  s = await waitFor(s => s.cordas && s.cordas.strings === 0, 3000);
  check(s.cordas.strings === 0, 'dedo parado 1 s no "Limpar tudo" apaga as cordas (' + s.cordas.strings + ')');
  await page.evaluate(() => { window.__fakeHands = null; });
}

// Roda de efeitos: junta os 5 dedos, abre, leva a palma para cima (Eletrônico), junta de novo
export async function wheel(page, waitFor, check, shots) {
  await freshCordas(page, waitFor);
  await page.evaluate(() => {
    const OPEN = [[0,0],[-.3,-.2],[-.45,-.4],[-.55,-.55],[-.65,-.7],[-.25,-.9],[-.28,-1.3],[-.3,-1.55],[-.32,-1.75],[0,-1],[0,-1.45],[0,-1.7],[0,-1.95],[.22,-.92],[.25,-1.32],[.27,-1.55],[.28,-1.75],[.4,-.8],[.47,-1.1],[.52,-1.28],[.56,-1.45]];
    const A = 16 / 9, k = .1;
    const hand = (cx, cy, together) => {
      const t = OPEN.map(p => [...p]);
      if (together) {
        [[4, -.08, -1.25], [8, -.04, -1.32], [12, 0, -1.35], [16, .04, -1.32], [20, .08, -1.27]].forEach(([i, x, y]) => { t[i] = [x, y]; });
        [[3, -.3, -.95], [7, -.15, -1.2], [11, 0, -1.25], [15, .12, -1.2], [19, .25, -1.1]].forEach(([i, x, y]) => { t[i] = [x, y]; });
      }
      return { handedness: 'Right', score: .97, points: t.map(([x, y]) => ({ x: cx + x * k / A, y: cy + y * k, z: 0 })) };
    };
    let t0 = null;
    window.__wheelPhase = 0; window.__hold = true; // __hold: congela na carga para fotografar a bolinha
    window.__fakeHands = now => {
      if (window.__hold) return [hand(.5, .65, true)];
      t0 ??= now - 600; // a carga já andou ~0,6 s
      const t = (now - t0) / 1000;
      if (t < 1.4) return [hand(.5, .65, true)];   // segura 1 s: a bolinha enche
      if (t < 1.8) return [hand(.5, .65, false)];
      if (window.__wheelPhase === 0) return [hand(.5, .65 - Math.min(.12, (t - 1.8) * .3), false)];
      return [hand(.5, .53, true)];
    };
  });
  let s = await waitFor(s => s.wheel === 'charging', 3000);
  check(s.wheel === 'charging', 'dedos juntos começam a carregar a bolinha (' + s.wheel + ')');
  s = await waitFor(s => s.wheel === 'ready', 3000);
  check(s.wheel === 'ready', 'segurando 1 s a bolinha fica cheia (' + s.wheel + ')');
  check(await page.evaluate(() => !document.querySelector('.charge-ball').hidden), 'bolinha de carga aparece na tela');
  await page.screenshot({ path: path.join(shots, 'roda-carregando.png') });
  await page.evaluate(() => { window.__hold = false; });
  s = await waitFor(s => s.wheel === 'open', 6000);
  check(s.wheel === 'open', 'juntar os 5 dedos e abrir abre a roda (' + s.wheel + ')');
  await page.waitForTimeout(1200);
  await page.screenshot({ path: path.join(shots, 'roda.png') });
  await page.evaluate(() => { window.__wheelPhase = 1; });
  s = await waitFor(s => s.cordas && s.cordas.timbre === 'eletro', 4000);
  check(s.cordas && s.cordas.timbre === 'eletro', 'palma para cima e juntar escolhe Eletrônico (' + JSON.stringify(s.cordas) + ', roda ' + s.wheel + ')');
  check(s.wheel !== 'open', 'roda fecha depois de escolher');
  await page.evaluate(() => { window.__fakeHands = null; });
}

// Quadrado: duas pinças desenham, soltam; o meio fica em negativo
export async function quadrado(page, waitFor, check, shots) {
  await page.evaluate(() => { window.__fakeHands = () => []; });
  for (const id of ['blast', 'quadrado']) { await page.click('#models-btn'); await page.click(`#models button[data-mode="${id}"]`); await waitFor(s => s.mode === id, 2000); }
  // brilho (Y) do pixel do centro de um print, lido com o ffmpeg (o canvas WebGL não guarda o quadro)
  const lum = async file => {
    const { execFileSync } = await import('node:child_process');
    const vp = page.viewportSize();
    const raw = execFileSync('ffmpeg', ['-v', 'error', '-i', file, '-vf', `crop=1:1:${Math.round(vp.width * .5)}:${Math.round(vp.height * .52)}`, '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-']);
    return .299 * raw[0] + .587 * raw[1] + .114 * raw[2];
  };
  await page.evaluate(() => {
    const OPEN = [[0,0],[-.3,-.2],[-.45,-.4],[-.55,-.55],[-.65,-.7],[-.25,-.9],[-.28,-1.3],[-.3,-1.55],[-.32,-1.75],[0,-1],[0,-1.45],[0,-1.7],[0,-1.95],[.22,-.92],[.25,-1.32],[.27,-1.55],[.28,-1.75],[.4,-.8],[.47,-1.1],[.52,-1.28],[.56,-1.45]];
    const A = 16 / 9, k = .1;
    const hand = (cx, cy, side, gap) => {
      const t = OPEN.map(p => [...p]); t[4] = [-.5, -1.1]; t[8] = [-.5 + gap, -1.1];
      const f = side === 'Left' ? -1 : 1;
      return { handedness: side, score: .97, points: t.map(([x, y]) => ({ x: cx + x * f * k / A, y: cy + y * k, z: 0 })) };
    };
    const t0 = performance.now();
    window.__fakeHands = now => {
      const t = (now - t0) / 1000, u = Math.min(1, t / 1.2);
      if (t < 1.4) return [hand(.47 - .17 * u, .62 - .15 * u, 'Left', .1), hand(.53 + .17 * u, .66 + .15 * u, 'Right', .1)];
      if (t < 1.8) return [hand(.3, .47, 'Left', 1.2), hand(.7, .81, 'Right', 1.2)];
      return [];
    };
  });
  let s = await waitFor(s => s.quadrado && s.quadrado.rects >= 1, 8000);
  check(s.quadrado && s.quadrado.rects === 1, 'duas pinças desenham um quadrado (' + JSON.stringify(s.quadrado) + ')');
  await page.evaluate(() => document.getElementById('vid').pause()); // congela o vídeo: mesmo quadro com e sem quadrado
  await page.waitForTimeout(400);
  const fa = path.join(shots, 'quadrado.png'), fb = path.join(shots, 'quadrado-sem.png');
  await page.screenshot({ path: fa });
  await page.keyboard.press('c');
  s = await waitFor(s => s.quadrado.rects === 0, 2000);
  await page.waitForTimeout(400);
  await page.screenshot({ path: fb });
  const yA = await lum(fa), yB = await lum(fb), sum = yA + yB; // negativo: Y(dentro) ≈ 0,93·255 − Y(fora) (escurecimento 0,85 linear ≈ 0,93 em sRGB)
  check(Math.abs(sum - 237) < 45, `dentro do quadrado o brilho inverte (com ${yA.toFixed(0)}, sem ${yB.toFixed(0)}, soma ${sum.toFixed(0)} ≈ 237)`);
  await page.evaluate(() => document.getElementById('vid').play());
  check(s.quadrado.rects === 0, 'tecla C apaga os quadrados');
  await page.evaluate(() => { window.__fakeHands = null; });
}

// celular em pé (Pixel 7): topo visível, nada vaza para os lados, painel fechado abre pelo botão, Cordas pelo menu
export async function mobile(page, waitFor, check, shots) {
  check(await page.isVisible('#top'), 'celular: topo com Modelos aparece');
  const over = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  check(over <= 0, 'celular: nada vaza para os lados (' + over + ' px)');
  check(await page.isHidden('#panel'), 'celular: painel começa fechado');
  await page.click('#panel-btn');
  check(await page.isVisible('#panel'), 'celular: botão Por dentro abre o painel');
  await page.click('#panel-btn');
  await page.click('#models-btn'); await page.click('#models button[data-mode="cordas"]');
  const s = await waitFor(s => s.mode === 'cordas', 2000);
  check(s.mode === 'cordas', 'celular: escolhe Cordas pelo menu');
  const tb = await page.locator('#top').boundingBox(), vp = page.viewportSize();
  check(tb.x >= 0 && tb.x + tb.width <= vp.width, 'celular: topo cabe na largura (' + JSON.stringify(tb) + ')');
  await page.screenshot({ path: path.join(shots, 'celular.png') });
}

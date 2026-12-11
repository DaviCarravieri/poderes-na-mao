// Teste de fumaça: abre a página no Chrome com uma webcam falsa (vídeo .y4m).
// Uso: node tools/smoke.mjs [--video arquivo.y4m] [--deny] [--blast] [--vanish] [--shots pasta]
// As bibliotecas da CDN são servidas de node_modules, para rodar sem internet de CDN.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { chromium, devices } from 'playwright-core';

const args = process.argv.slice(2);
const flag = f => args.includes(f);
const opt = (f, d) => { const i = args.indexOf(f); return i >= 0 ? args[i + 1] : d; };
const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const VIDEO = opt('--video', '/tmp/cam720.y4m');
const SHOTS = opt('--shots', '/tmp/pnm-shots');
const CHROME = process.env.CHROME || '/usr/bin/google-chrome';
fs.mkdirSync(SHOTS, { recursive: true });

const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.wasm': 'application/wasm' };
const server = http.createServer((req, res) => {
  const p = path.join(ROOT, decodeURIComponent(req.url.split('?')[0]).replace(/\/$/, '/index.html'));
  if (!p.startsWith(ROOT) || !fs.existsSync(p)) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { 'content-type': TYPES[path.extname(p)] || 'application/octet-stream' });
  fs.createReadStream(p).pipe(res);
});
await new Promise(r => server.listen(0, '127.0.0.1', r));
const base = `http://127.0.0.1:${server.address().port}/`;

const launchArgs = ['--use-fake-device-for-media-stream', `--use-file-for-fake-video-capture=${VIDEO}`, '--no-proxy-server', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'];
launchArgs.push(flag('--deny') ? '--deny-permission-prompts' : '--use-fake-ui-for-media-stream');
const browser = await chromium.launch({ executablePath: CHROME, args: launchArgs });
const page = await browser.newPage(flag('--mobile') ? { ...devices['Pixel 7'], acceptDownloads: true } : { viewport: { width: 1280, height: 720 }, acceptDownloads: true });
const errors = [];
page.on('pageerror', e => errors.push(e.message));
page.on('console', m => { if (m.type() === 'error' && !/favicon|^INFO:/.test(m.text())) errors.push('console: ' + m.text()); });

// CDN → node_modules
const CDN = [
  ['https://cdn.jsdelivr.net/npm/three@0.170.0/', 'node_modules/three/'],
  ['https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/', 'node_modules/@mediapipe/tasks-vision/'],
];
await page.route('https://cdn.jsdelivr.net/**', route => {
  const u = route.request().url();
  for (const [pre, dir] of CDN) if (u.startsWith(pre)) {
    const f = path.join(ROOT, dir, u.slice(pre.length).split('?')[0]);
    if (fs.existsSync(f)) return route.fulfill({ path: f, contentType: TYPES[path.extname(f)] || 'application/octet-stream' });
  }
  return route.abort();
});
if (flag('--nocdn')) await page.route('https://cdn.jsdelivr.net/**', r => r.abort());

let failed = false;
const check = (ok, msg) => { console.log((ok ? 'ok   ' : 'FAIL ') + msg); if (!ok) failed = true; };
const state = () => page.evaluate(() => window.__app && window.__app.state);
const waitFor = async (fn, ms) => { const t = Date.now(); while (Date.now() - t < ms) { const s = await state(); if (s && fn(s)) return s; await page.waitForTimeout(250); } return state(); };

try {
  await page.goto(base + '?debug');
  if (flag('--mobile')) {
    const box = await page.locator('#start .card').boundingBox(), vp = page.viewportSize();
    check(box && box.x >= 0 && box.y >= 0 && box.x + box.width <= vp.width && box.y + box.height <= vp.height, `celular: janela de entrada cabe na tela (${JSON.stringify(box)} em ${vp.width}×${vp.height})`);
    await page.screenshot({ path: path.join(SHOTS, 'celular-entrada.png') });
  }
  if (!flag('--nocdn')) await page.click('#go');
  if (flag('--nocdn')) {
    await page.waitForTimeout(9000);
    const err = await page.textContent('#err');
    check(/bibliotecas|internet|rede/i.test(err || ''), 'CDN bloqueada mostra mensagem: ' + JSON.stringify(err));
    errors.length = 0; // os erros de carregamento são esperados aqui
  } else if (flag('--deny')) {
    await page.waitForTimeout(3000);
    const err = await page.textContent('#err');
    check(/bloquead/i.test(err || ''), 'câmera negada mostra mensagem: ' + JSON.stringify(err));
  } else {
    const s = await waitFor(s => s.hands >= 1, 30000);
    check(s && s.hands >= 1, 'rastreio encontrou mão (hands=' + (s && s.hands) + ')');
    check(s && s.fps > 0, 'painel mede FPS (' + (s && s.fps) + ')');
    await page.screenshot({ path: path.join(SHOTS, 'etapa1.png') });
    if (flag('--blast') || flag('--vanish') || flag('--mask') || flag('--train') || flag('--quality') || flag('--rec') || flag('--modes') || flag('--cordas') || flag('--wheel') || flag('--quadrado') || flag('--mobile')) {
      const mod = await import(`./scenarios.mjs`);
      if (flag('--blast')) await mod.blast(page, waitFor, check, SHOTS);
      if (flag('--vanish')) await mod.vanish(page, waitFor, check, SHOTS);
      if (flag('--rec')) await mod.rec(page, waitFor, check, SHOTS);
      if (flag('--quality')) await mod.quality(page, waitFor, check, SHOTS);
      if (flag('--train')) await mod.train(page, waitFor, check, SHOTS);
      if (flag('--mask')) await mod.maskRed(page, waitFor, check, SHOTS);
      if (flag('--modes')) await mod.modes(page, waitFor, check, SHOTS);
      if (flag('--cordas')) await mod.cordas(page, waitFor, check, SHOTS);
      if (flag('--wheel')) await mod.wheel(page, waitFor, check, SHOTS);
      if (flag('--quadrado')) await mod.quadrado(page, waitFor, check, SHOTS);
      if (flag('--mobile')) await mod.mobile(page, waitFor, check, SHOTS);
    }
  }
  check(errors.length === 0, 'sem erros na página' + (errors.length ? ': ' + errors.slice(0, 3).join(' | ') : ''));
} catch (e) { check(false, 'exceção: ' + e.message); }
await browser.close(); server.close();
console.log(failed ? 'SMOKE FAIL' : 'SMOKE PASS');
process.exit(failed ? 1 : 0);

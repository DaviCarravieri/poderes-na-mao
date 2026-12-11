// Timbres sintetizados com Web Audio (sem arquivos de som). play(timbre, freq, vel).
export const TIMBRES = ['eletro', 'berimbau', 'piano', 'kalimba', 'violao', 'pad'];
export const LABELS = { eletro: 'Eletrônico', berimbau: 'Berimbau', piano: 'Piano', kalimba: 'Kalimba', violao: 'Violão', pad: 'Pad' };
// cores fortes: com a borda escura do tubo cromado, aparecem em câmera clara e escura
export const COLORS = { eletro: '#2fd4ff', berimbau: '#ffb31a', piano: '#ff4fa8', kalimba: '#8f7bff', violao: '#ff6b2b', pad: '#2be89a' };

export function createInstruments(ac, out) {
  if (!ac) return { play() {} };
  const master = ac.createGain(); master.gain.value = .5; master.connect(out || ac.destination);
  const noiseBuf = sec => { const b = ac.createBuffer(1, Math.floor(ac.sampleRate * sec), ac.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; return b; };
  const noise = noiseBuf(.08);

  // eco curto do eletrônico (um só, compartilhado)
  const echo = ac.createDelay(1); echo.delayTime.value = .24;
  const fb = ac.createGain(); fb.gain.value = .32; const wet = ac.createGain(); wet.gain.value = .35;
  echo.connect(fb); fb.connect(echo); echo.connect(wet); wet.connect(master);

  const env = (t, peak, attack, decay, to = master) => {
    const g = ac.createGain();
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + attack); g.gain.exponentialRampToValueAtTime(.0001, t + attack + decay);
    g.connect(to); return g;
  };
  const osc = (type, f, t, stop, to) => { const o = ac.createOscillator(); o.type = type; o.frequency.value = f; o.connect(to); o.start(t); o.stop(stop); return o; };
  const filt = (type, f, q, to) => { const b = ac.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; b.connect(to); return b; };
  const hit = (t, peak, hp, len, to = master) => { // ataque de ruído (martelo, palheta, caxixi)
    const n = ac.createBufferSource(); n.buffer = noise; const g = env(t, peak, .001, len, to);
    n.connect(filt('highpass', hp, .7, g)); n.start(t); n.stop(t + len + .05);
  };

  // violão: Karplus-Strong calculado uma vez por nota (ruído que passa por um atraso com filtro)
  const ksCache = new Map();
  const ks = f => {
    const key = Math.round(f);
    if (ksCache.has(key)) return ksCache.get(key);
    const sr = ac.sampleRate, n = Math.floor(sr * 2.4), b = ac.createBuffer(1, n, sr), d = b.getChannelData(0);
    const P = Math.max(2, Math.round(sr / f)), ring = new Float32Array(P);
    for (let i = 0; i < P; i++) ring[i] = Math.random() * 2 - 1;
    for (let i = 0, j = 0; i < n; i++) { const nx = (j + 1) % P; const v = .996 * .5 * (ring[j] + ring[nx]); d[i] = ring[j]; ring[j] = v; j = nx; }
    ksCache.set(key, b); return b;
  };

  const SYNTH = {
    // eletrônico: duas serras desafinadas, filtro ressonante que fecha e eco
    eletro(f, v, t) {
      const g = env(t, .26 * v, .004, 1.6); g.connect(echo);
      const lp = filt('lowpass', f * 10, 9, g);
      lp.frequency.setValueAtTime(f * 12, t); lp.frequency.exponentialRampToValueAtTime(f * 1.2, t + 1.1);
      const a = osc('sawtooth', f, t, t + 1.7, lp), b = osc('square', f * 1.005, t, t + 1.7, lp); b.detune.value = 8;
      osc('sine', f / 2, t, t + 1.7, env(t, .2 * v, .004, 1.2));
    },
    // berimbau: corda de aço batida, a cabaça abrindo e fechando ("uóóm") e o caxixi
    berimbau(f, v, t) {
      const g = env(t, .4 * v, .003, 1.8);
      const bp = filt('bandpass', f * 3, 7, g);
      bp.frequency.setValueAtTime(f * 1.5, t); bp.frequency.exponentialRampToValueAtTime(f * 5, t + .35); bp.frequency.exponentialRampToValueAtTime(f * 2, t + 1.3);
      const o = osc('sawtooth', f, t, t + 1.9, bp);
      o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(f * 1.06, t + .18); // dobrão encostando na corda
      osc('triangle', f, t, t + 1.9, env(t, .18 * v, .003, 1.5));
      hit(t, .12 * v, 4000, .06); hit(t + .12, .06 * v, 5000, .05); // caxixi
    },
    // piano: parciais com leve desafinação, martelo e cauda longa
    piano(f, v, t) {
      [[1, .45, 2.6], [2.003, .18, 1.8], [3.01, .08, 1.2], [4.02, .04, .8]].forEach(([m, a, d]) => osc('sine', f * m, t, t + d + .1, env(t, a * v, .004, d)));
      osc('triangle', f, t, t + 2.7, env(t, .12 * v, .004, 2.6));
      hit(t, .07 * v, 2500, .03);
    },
    // kalimba: seno puro + parcial ~5,9× que some rápido, toque metálico
    kalimba(f, v, t) {
      osc('sine', f * 2, t, t + 2.1, env(t, .45 * v, .002, 2));
      osc('sine', f * 2 * 5.93, t, t + .3, env(t, .12 * v, .001, .18));
      hit(t, .04 * v, 6000, .015);
    },
    // violão: corda pinçada de verdade (Karplus-Strong)
    violao(f, v, t) {
      const s = ac.createBufferSource(); s.buffer = ks(f);
      const g = env(t, .55 * v, .002, 2.2), lp = filt('lowpass', 3500, .5, g);
      s.connect(lp); s.start(t); s.stop(t + 2.3);
    },
    // pad: sintetizador largo, entra devagar e some devagar
    pad(f, v, t) {
      const g = env(t, .2 * v, .25, 2.6), lp = filt('lowpass', f * 3.5, .8, g);
      const a = osc('sawtooth', f, t, t + 2.9, lp), b = osc('sawtooth', f, t, t + 2.9, lp); a.detune.value = -9; b.detune.value = 9;
      osc('triangle', f * 2, t, t + 2.9, lp);
    },
  };

  return {
    play(timbre, freq, vel = 1) {
      if (ac.state === 'suspended') ac.resume?.();
      (SYNTH[timbre] || SYNTH.piano)(freq, Math.min(1, Math.max(.1, vel)), ac.currentTime + .005);
    },
  };
}

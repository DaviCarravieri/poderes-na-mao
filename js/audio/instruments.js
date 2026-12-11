// Timbres sintetizados com Web Audio (sem arquivos de som). play(timbre, freq, vel).
export const TIMBRES = ['saw', 'bell', 'marimba', 'bass', 'strings', 'piano'];
export const COLORS = { piano: '#ff7ad9', bell: '#38c8ff', marimba: '#ffc23a', saw: '#c8ff3a', strings: '#ff9a3a', bass: '#ff4a5a' };

export function createInstruments(ac, out) {
  if (!ac) return { play() {} };
  const master = ac.createGain(); master.gain.value = .5; master.connect(out || ac.destination);
  const noise = (() => { const b = ac.createBuffer(1, ac.sampleRate * .05, ac.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; return b; })();

  const env = (t, peak, attack, decay) => {
    const g = ac.createGain();
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + attack); g.gain.exponentialRampToValueAtTime(.0001, t + attack + decay);
    g.connect(master); return g;
  };
  const osc = (type, f, t, stop, to) => { const o = ac.createOscillator(); o.type = type; o.frequency.value = f; o.connect(to); o.start(t); o.stop(stop); return o; };

  const filt = (type, f, q, to) => { const b = ac.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; b.connect(to); return b; };

  const SYNTH = {
    // serra com filtro que fecha: som de sintetizador
    saw(f, v, t) {
      const g = env(t, .3 * v, .005, .7), lp = filt('lowpass', f * 8, 6, g);
      lp.frequency.setValueAtTime(f * 10, t); lp.frequency.exponentialRampToValueAtTime(f * 1.5, t + .6);
      osc('sawtooth', f, t, t + .8, lp);
    },
    // sino: FM com razão 3,5 e cauda longa
    bell(f, v, t) {
      const g = env(t, .35 * v, .003, 2);
      const car = ac.createOscillator(); car.frequency.value = f * 2;
      const mod = ac.createOscillator(); mod.frequency.value = f * 2 * 3.5;
      const depth = ac.createGain(); depth.gain.setValueAtTime(f * 6, t); depth.gain.exponentialRampToValueAtTime(f * .2, t + 1.5);
      mod.connect(depth); depth.connect(car.frequency); car.connect(g);
      car.start(t); mod.start(t); car.stop(t + 2.1); mod.stop(t + 2.1);
    },
    // marimba: seno + parcial 4× que some rápido
    marimba(f, v, t) {
      const g = env(t, .5 * v, .002, .4); osc('sine', f, t, t + .5, g);
      const g2 = env(t, .2 * v, .002, .08); osc('sine', f * 4, t, t + .15, g2);
    },
    // baixo: triângulo uma oitava abaixo, filtrado
    bass(f, v, t) {
      const g = env(t, .6 * v, .01, .9), lp = filt('lowpass', 600, 1, g);
      osc('triangle', f / 2, t, t + 1, lp); osc('sine', f / 2, t, t + 1, lp);
    },
    // cordas: duas serras desafinadas, ataque lento
    strings(f, v, t) {
      const g = env(t, .22 * v, .15, 1.1), lp = filt('lowpass', f * 4, .7, g);
      const a = osc('sawtooth', f, t, t + 1.4, lp), b = osc('sawtooth', f, t, t + 1.4, lp);
      a.detune.value = -7; b.detune.value = 7;
    },
    // corda beliscada: triângulo + oitava, decaimento de ~1,2 s e um "clique" de ataque
    piano(f, v, t) {
      const g = env(t, .5 * v, .005, 1.2);
      osc('triangle', f, t, t + 1.4, g);
      const g2 = env(t, .12 * v, .005, .6); osc('sine', f * 2, t, t + .8, g2);
      const n = ac.createBufferSource(); n.buffer = noise; const hp = ac.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 2500;
      const gn = env(t, .08 * v, .001, .03); n.connect(hp); hp.connect(gn); n.start(t);
    },
  };

  return {
    play(timbre, freq, vel = 1) {
      if (ac.state === 'suspended') ac.resume?.();
      (SYNTH[timbre] || SYNTH.piano)(freq, Math.min(1, Math.max(.1, vel)), ac.currentTime + .005);
    },
  };
}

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

  const SYNTH = {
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

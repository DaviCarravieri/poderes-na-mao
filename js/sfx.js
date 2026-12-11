// Sons sintetizados com Web Audio: zumbido da carga, estrondo e chiado do raio.
// ac/out: contexto de áudio e saída compartilhados pelo site (um só AudioContext para todos os modelos).
export function createSfx(ac, out) {
  if (!ac) return { update() {}, resume() {} };
  const master = ac.createGain(); master.gain.value = .7; master.connect(out || ac.destination);
  const noise = (() => { const b = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; return b; })();

  // zumbido: serra + seno filtrados, sobem com a carga
  const saw = ac.createOscillator(); saw.type = 'sawtooth';
  const sub = ac.createOscillator(); sub.type = 'sine';
  const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.Q.value = 7;
  const hum = ac.createGain(); hum.gain.value = 0;
  saw.connect(lp); sub.connect(lp); lp.connect(hum); hum.connect(master); saw.start(); sub.start();

  // chiado contínuo do raio
  const hiss = ac.createBufferSource(); hiss.buffer = noise; hiss.loop = true;
  const bp = ac.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 900; bp.Q.value = .7;
  const beam = ac.createGain(); beam.gain.value = 0;
  hiss.connect(bp); bp.connect(beam); beam.connect(master); hiss.start();

  let last = 'idle';
  function boom() {
    const t = ac.currentTime;
    const o = ac.createOscillator(); o.frequency.setValueAtTime(140, t); o.frequency.exponentialRampToValueAtTime(32, t + 1);
    const g = ac.createGain(); g.gain.setValueAtTime(.9, t); g.gain.exponentialRampToValueAtTime(.0001, t + 1.2);
    o.connect(g); g.connect(master); o.start(t); o.stop(t + 1.3);
  }
  return {
    resume() { ac.resume?.(); },
    update(b) {
      const t = ac.currentTime, c = b.phase === 'firing' ? 0 : b.charge;
      hum.gain.setTargetAtTime(c > .02 ? .04 + c * .18 : 0, t, .05);
      saw.frequency.setTargetAtTime(55 + c * 170, t, .08); sub.frequency.setTargetAtTime(42 + c * 40, t, .08);
      lp.frequency.setTargetAtTime(220 + c * 2000, t, .08);
      beam.gain.setTargetAtTime(b.phase === 'firing' ? .22 : 0, t, b.phase === 'firing' ? .03 : .15);
      if (b.phase === 'firing' && last !== 'firing') boom();
      last = b.phase;
    },
  };
}

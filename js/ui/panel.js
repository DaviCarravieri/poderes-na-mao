// Painel "por dentro": o que a máquina está vendo agora.
const BLAST = { idle: 'parado', charging: 'carregando', charged: 'carregado!', firing: 'disparando' };

export function createPanel(el) {
  const $ = id => el.querySelector('#' + id);
  const f = { fps: $('p-fps'), hands: $('p-hands'), conf: $('p-conf'), gesture: $('p-gesture'), blast: $('p-blast'), charge: $('p-charge'), quality: $('p-quality') };
  let last = '';
  return {
    setVisible(v) { el.hidden = !v; },
    get visible() { return !el.hidden; },
    update({ fps = 0, hands = 0, confidence = null, gesture = null, blast = 'idle', charge = 0, quality = 'alta' }) {
      const key = [Math.round(fps), hands, confidence?.toFixed(2), gesture, blast, quality].join('|');
      f.charge.style.width = Math.round(charge * 100) + '%';
      if (key === last) return; last = key;
      f.fps.textContent = Math.round(fps);
      f.hands.textContent = hands;
      f.conf.textContent = confidence == null ? '–' : Math.round(confidence * 100) + '%';
      f.gesture.textContent = gesture || '–';
      f.blast.textContent = BLAST[blast] || blast;
      f.quality.textContent = quality;
    },
  };
}

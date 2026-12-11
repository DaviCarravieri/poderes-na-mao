// Painel "por dentro": o que a máquina está vendo agora. Linhas fixas + linhas do modelo ativo.
export function createPanel(el) {
  const $ = id => el.querySelector('#' + id);
  const f = { fps: $('p-fps'), hands: $('p-hands'), conf: $('p-conf'), model: $('p-model'), rows: $('p-rows'), meter: $('p-meter'), charge: $('p-charge'), quality: $('p-quality') };
  let last = '';
  return {
    setVisible(v) { el.hidden = !v; },
    get visible() { return !el.hidden; },
    update({ fps = 0, hands = 0, confidence = null, quality = 'alta', model = '', rows = [], meter = null }) {
      f.meter.hidden = meter == null;
      if (meter != null) f.charge.style.width = Math.round(meter * 100) + '%';
      const key = [Math.round(fps), hands, confidence?.toFixed(2), quality, model, JSON.stringify(rows)].join('|');
      if (key === last) return; last = key;
      f.fps.textContent = Math.round(fps);
      f.hands.textContent = hands;
      f.conf.textContent = confidence == null ? '–' : Math.round(confidence * 100) + '%';
      f.model.textContent = model;
      f.quality.textContent = quality;
      f.rows.replaceChildren(...rows.flatMap(([k, v]) => { const dt = document.createElement('dt'), dd = document.createElement('dd'); dt.textContent = k; dd.textContent = v; return [dt, dd]; }));
    },
  };
}

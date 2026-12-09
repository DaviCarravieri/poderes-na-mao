// Tela de treino do selo: grava amostras do selo e de "outros gestos", salva no navegador.
import { createModel, addSample, counts, toJSON, fromJSON, SEAL } from '../gestures/seal.js';

const KEY = 'seal-model';
const SAMPLE_MS = 100, REC_MS = 5000, PREP_MS = 2000;

export async function loadModel() {
  try { const s = localStorage.getItem(KEY); if (s) return fromJSON(JSON.parse(s)); } catch {}
  try { const r = await fetch('assets/seal-model.json'); if (r.ok) return fromJSON(await r.json()); } catch {}
  return createModel();
}

export function createTrainer(el, getModel, setModel) {
  const $ = s => el.querySelector(s);
  let rec = null; // { label, until, start, last }
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(toJSON(getModel()))); } catch {} };
  const render = () => {
    const c = counts(getModel());
    $('#t-seal').textContent = c.seal; $('#t-other').textContent = c.other;
    const ok = c.seal >= SEAL.minPerClass && c.other >= SEAL.minPerClass;
    $('#t-status').textContent = rec ? (rec.start > performance.now() ? 'Prepare o gesto…' : `Gravando ${rec.label === 'seal' ? 'SELO' : 'OUTROS'}…`)
      : ok ? 'Pronto: faça o selo para sumir.' : `Faltam amostras: mínimo ${SEAL.minPerClass} de cada.`;
    for (const b of el.querySelectorAll('[data-rec]')) b.disabled = !!rec;
  };

  el.querySelectorAll('[data-rec]').forEach(b => b.addEventListener('click', () => {
    const now = performance.now();
    rec = { label: b.dataset.rec, start: now + PREP_MS, until: now + PREP_MS + REC_MS, last: 0 };
    render();
  }));
  $('#t-clear').addEventListener('click', () => { setModel(createModel()); save(); render(); });
  $('#t-export').addEventListener('click', () => {
    const out = $('#t-json'); out.hidden = false; out.value = JSON.stringify(toJSON(getModel()));
    out.select(); navigator.clipboard?.writeText(out.value).then(() => { $('#t-status').textContent = 'JSON copiado.'; }, () => {});
  });
  $('#t-close').addEventListener('click', () => { el.hidden = true; });
  render();

  return {
    get recording() { return !!rec; },
    get open() { return !el.hidden; },
    toggle() { el.hidden = !el.hidden; render(); },
    // chamado a cada quadro com as mãos atuais
    update(hands, aspect, now) {
      if (!rec) return;
      if (now >= rec.until) { rec = null; save(); render(); return; }
      if (now >= rec.start && now - rec.last >= SAMPLE_MS && hands.length) {
        addSample(getModel(), hands, aspect, rec.label); rec.last = now;
      }
      render();
    },
  };
}

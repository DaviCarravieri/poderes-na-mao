// Grava o canvas (sem som) com MediaRecorder e baixa o vídeo + o JSON dos quadros.
const TYPES = ['video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm', 'video/mp4'];

function download(blob, name) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = name;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 10000);
}
const stamp = () => { const d = new Date(), p = n => String(n).padStart(2, '0'); return `${p(d.getHours())}h${p(d.getMinutes())}m${p(d.getSeconds())}s`; };

// getLog() devolve o objeto que vira o JSON. onTick(seg) e onStop() atualizam a interface.
export function createRecorder(canvas, { maxSec = 60, getLog, onStart, onTick, onStop } = {}) {
  let rec = null, chunks = [], timer = 0, started = 0;
  const mime = window.MediaRecorder ? TYPES.find(t => MediaRecorder.isTypeSupported(t)) : null;

  function stop() { if (rec && rec.state !== 'inactive') rec.stop(); }

  return {
    supported: !!mime,
    get recording() { return !!rec; },
    start() {
      if (rec || !mime) return false;
      const stream = canvas.captureStream(30);
      rec = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: 5e6 });
      chunks = [];
      rec.ondataavailable = e => { if (e.data.size) chunks.push(e.data); };
      rec.onstop = () => {
        clearInterval(timer);
        const name = 'diagnostico-' + stamp();
        download(new Blob(chunks, { type: mime }), name + (mime.includes('mp4') ? '.mp4' : '.webm'));
        download(new Blob([JSON.stringify(getLog())], { type: 'application/json' }), name + '.json');
        stream.getTracks().forEach(t => t.stop());
        rec = null; onStop?.();
      };
      rec.start(500);
      started = performance.now(); onStart?.();
      timer = setInterval(() => {
        const s = (performance.now() - started) / 1000;
        onTick?.(s);
        if (s >= maxSec) stop();
      }, 250);
      return true;
    },
    stop,
  };
}

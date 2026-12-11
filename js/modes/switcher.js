// Troca de modelos: cada modelo tem enter(ctx), update(frame) e exit().
export function createModeSwitcher(modes, defaultId = 'blast') {
  let active = modes.find(m => m.id === defaultId) || modes[0], ctx = null;
  return {
    get active() { return active; },
    get modes() { return modes; },
    // liga o modelo ativo pela primeira vez (quando a câmera e o palco já existem)
    start(c) { ctx = c; active.enter(ctx); },
    switchTo(id) {
      const next = modes.find(m => m.id === id);
      if (!next || next === active) return false;
      active.exit();
      active = next;
      active.enter(ctx);
      return true;
    },
  };
}

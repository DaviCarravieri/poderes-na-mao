// Modelo ainda em construção: só avisa. (Substituído nas próximas etapas.)
export function createStubMode(id, name) {
  let ctx;
  return {
    id, name,
    enter(c) { ctx = c; ctx.toast(`${name}: em construção, chega na próxima etapa.`); },
    exit() {},
    update() {},
    panel: () => ({ rows: [[name, 'em breve']] }),
  };
}

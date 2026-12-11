// Pedido de câmera: no PC, 1280×720 (16:9, bom para gravar o vídeo); no celular em pé, a câmera em pé.
export function cameraConstraints({ portrait }) {
  return portrait
    ? { width: { ideal: 720 }, height: { ideal: 1280 }, facingMode: 'user' }
    : { width: { ideal: 1280 }, height: { ideal: 720 }, aspectRatio: 16 / 9, facingMode: 'user' };
}

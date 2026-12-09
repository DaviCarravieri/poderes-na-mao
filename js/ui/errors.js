// Mensagens para os erros de câmera mais comuns.
export function cameraError(e) {
  switch (e?.name) {
    case 'NotAllowedError': case 'SecurityError': return 'Câmera bloqueada: libere no cadeado da barra de endereço e tente de novo.';
    case 'NotFoundError': case 'OverconstrainedError': return 'Nenhuma webcam encontrada.';
    case 'NotReadableError': case 'AbortError': return 'A câmera está em uso por outro app (Teams, Zoom, Meet…). Feche e tente de novo.';
    default: return 'Algo deu errado: ' + (e?.message || e);
  }
}

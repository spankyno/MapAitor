// Controles propios de pan y zoom con rueda sobre la zona del mapa.
//
// Por qué propios y no los handlers nativos de MapLibre: en producción
// (16-12-2026) arrastrar sobre el mapa no desplazaba el encuadre y la
// rueda no hacía zoom, con cursor de flecha en vez de grab: los handlers
// nativos, que escuchan sobre el lienzo interno de MapLibre, no recibían
// el puntero (alguna capa superpuesta lo interceptaba o el CSS servido
// no coincidía). Escuchando sobre #mapa-zona, que es la superficie
// visible completa, el control funciona aunque el lienzo interno o el
// CSS fallen. Los handlers nativos equivalentes se desactivan para que
// nunca haya doble desplazamiento ni doble zoom.

// Umbral en píxeles para que un clic (colocar nota, seleccionar) no se
// convierta en un micro-desplazamiento del mapa. Es pequeño para que el
// pan no se sienta perezoso: al superarlo se aplica todo el recorrido.
export const UMBRAL_ARRASTRE_PX = 3;

/**
 * Offset para mapa.panBy() cuando el cursor se ha movido (dx, dy).
 *
 * Semántica de panBy en MapLibre: un offset positivo desplaza el centro
 * geográfico hacia el este/sur, es decir, el contenido se mueve hacia la
 * izquierda/arriba en pantalla. Para que el contenido siga al cursor
 * (arrastrar a la derecha mueve el mapa a la derecha y el centro va
 * hacia el oeste), el offset debe ser el contrario del movimiento.
 */
export function desplazamientoPan(dx: number, dy: number): [number, number] {
  return [-dx || 0, -dy || 0];
}

/** ¿El recorrido desde el punto inicial ya cuenta como arrastre? */
export function superaUmbralArrastre(dx: number, dy: number): boolean {
  return Math.hypot(dx, dy) >= UMBRAL_ARRASTRE_PX;
}

/**
 * Incremento de zoom para un evento de rueda.
 *
 * deltaY negativo (rueda hacia arriba/alejando de ti) acerca; positivo
 * aleja. Se normaliza deltaMode: 0 = píxeles, 1 = líneas (ratones que
 * reportan líneas, ~16 px por línea), 2 = páginas (~800 px). Un «clic»
 * de rueda típico (deltaY = ±100) da ∓0,3 niveles: suave pero visible.
 * Se limita a ±1 nivel por evento para que un giro brusco no salte.
 */
export function deltaZoomRueda(deltaY: number, deltaMode: number): number {
  const factorModo = deltaMode === 1 ? 16 : deltaMode === 2 ? 800 : 1;
  const pixeles = deltaY * factorModo;
  const delta = -pixeles * 0.003;
  return Math.max(-1, Math.min(1, delta)) || 0;
}

// Decisión de cuándo entra la fuente de mapas alternativa.
//
// OpenFreeMap es la fuente principal. VersaTiles solo entra si
// OpenFreeMap deja de responder de verdad: varios errores de teselas
// en poco tiempo o ninguna tesela cargada tras un plazo razonable.
// Un error aislado (una tesela 404 al borde del mundo, un corte de un
// segundo) no cambia la fuente. Una vez en la alternativa no se
// vuelve atrás en la misma sesión: oscilar entre fuentes a mitad de
// edición sería peor que quedarse con la que funciona; al recargar
// se vuelve a intentar primero con OpenFreeMap.

import type { ProveedorMapa } from './mapa';

export type AccionFuente =
  | 'ninguna'
  | 'activar-alternativa'
  | 'avisar-sin-mapa';

export const ERRORES_PARA_ALTERNATIVA = 4;
export const VENTANA_ERRORES_MS = 10_000;
export const PLAZO_SIN_TESELAS_MS = 12_000;

export class DetectorFuente {
  proveedor: ProveedorMapa = 'openfreemap';
  private errores: number[] = [];
  private teselasCargadas = false;
  private avisoSinMapaDado = false;

  /** Se ha pintado al menos una tanda completa de teselas. */
  registrarCarga(): void {
    this.teselasCargadas = true;
    this.errores = [];
  }

  /**
   * Error de teselas/glifos de la fuente activa. Devuelve la acción
   * a tomar: activar la alternativa solo tras errores repetidos en
   * la ventana; si ya estamos en la alternativa y también falla de
   * forma repetida, avisar de que no hay mapa base (una sola vez).
   */
  registrarError(ahora: number): AccionFuente {
    this.errores = this.errores.filter(
      (t) => ahora - t <= VENTANA_ERRORES_MS,
    );
    this.errores.push(ahora);
    if (this.errores.length < ERRORES_PARA_ALTERNATIVA) return 'ninguna';
    return this.escalar();
  }

  /**
   * Comprobación por plazo: si tras PLAZO_SIN_TESELAS_MS desde que
   * se pidió la fuente activa no ha cargado ninguna tesela, se
   * escala igual que con errores repetidos. Si ya cargó, nada.
   */
  comprobarPlazo(): AccionFuente {
    if (this.teselasCargadas) return 'ninguna';
    return this.escalar();
  }

  /** Fallo confirmado por otra vía (p. ej. la exportación). */
  forzarAlternativa(): AccionFuente {
    if (this.proveedor !== 'openfreemap') return 'ninguna';
    return this.escalar();
  }

  private escalar(): AccionFuente {
    this.errores = [];
    this.teselasCargadas = false;
    if (this.proveedor === 'openfreemap') {
      this.proveedor = 'versatiles';
      return 'activar-alternativa';
    }
    if (this.avisoSinMapaDado) return 'ninguna';
    this.avisoSinMapaDado = true;
    return 'avisar-sin-mapa';
  }
}

/** ¿El error de MapLibre viene de la fuente de teselas activa? */
export function esErrorDeFuente(
  evento: { sourceId?: string; error?: { message?: string } },
  idFuente: string,
  proveedor: ProveedorMapa,
): boolean {
  if (evento.sourceId === idFuente) return true;
  const mensaje = evento.error?.message ?? '';
  const host = proveedor === 'versatiles'
    ? 'tiles.versatiles.org'
    : 'tiles.openfreemap.org';
  return mensaje.includes(host);
}

// Decisión de cuándo entra la fuente de mapas alternativa.
//
// OpenFreeMap es la fuente principal. VersaTiles solo entra si
// OpenFreeMap deja de responder de verdad: varios errores de teselas
// en poco tiempo, el TileJSON inicial caído sin haber cargado nunca,
// o ninguna carga positiva tras un plazo razonable. Un error aislado
// (una tesela 404 al borde del mundo, un corte de un segundo, un
// glifo suelto con el mapa pintando) no cambia la fuente. Una vez en
// la alternativa no se vuelve atrás en la misma sesión: oscilar entre
// fuentes a mitad de edición sería peor que quedarse con la que
// funciona; al recargar se vuelve a intentar primero con OpenFreeMap.
//
// Ojo con el arranque en frío: si el TileJSON inicial falla, MapLibre
// nunca pide teselas y areTilesLoaded() devuelve true por vacuidad
// (no hay teselas, o todas están en error), así que NO sirve como
// prueba de carga. Aquí solo cuenta la evidencia positiva: TileJSON
// recibido o una tesela en estado «loaded» (ver esCargaPositiva).

import type { ProveedorMapa } from './mapa';

export type AccionFuente =
  | 'ninguna'
  | 'activar-alternativa'
  | 'avisar-sin-mapa';

/** Qué parte de la fuente ha fallado, según el error de MapLibre. */
export type TipoErrorFuente = 'metadatos' | 'glifos' | 'tesela';

export const ERRORES_PARA_ALTERNATIVA = 4;
export const VENTANA_ERRORES_MS = 10_000;
export const PLAZO_SIN_TESELAS_MS = 12_000;

export class DetectorFuente {
  proveedor: ProveedorMapa = 'openfreemap';
  private errores: number[] = [];
  // Evidencia positiva de que la fuente activa ha respondido de
  // verdad (TileJSON o tesela cargada). Sin esto, al vencer el plazo
  // se escala aunque no haya habido errores suficientes: es el caso
  // de la fuente caída desde antes de abrir la aplicación.
  private cargaPositiva = false;
  private avisoSinMapaDado = false;

  /** La fuente activa ha respondido: TileJSON o tesela cargada. */
  registrarCarga(): void {
    this.cargaPositiva = true;
    this.errores = [];
  }

  /** ¿Hay evidencia positiva de carga de la fuente activa? */
  get haCargado(): boolean {
    return this.cargaPositiva;
  }

  /**
   * Error de la fuente activa. Devuelve la acción a tomar.
   *
   * Si la fuente nunca ha cargado y falla su TileJSON, no hay mapa
   * que proteger ni teselas que vayan a llegar: se escala al momento
   * sin esperar a acumular errores. El resto de errores (teselas,
   * glifos) solo escala tras repetirse en la ventana, para que un
   * fallo aislado con el mapa pintando no cambie la fuente. Si ya
   * estamos en la alternativa y también falla, se avisa de que no
   * hay mapa base (una sola vez).
   */
  registrarError(
    ahora: number,
    tipo: TipoErrorFuente = 'tesela',
  ): AccionFuente {
    if (!this.cargaPositiva && tipo === 'metadatos') {
      return this.escalar();
    }
    this.errores = this.errores.filter(
      (t) => ahora - t <= VENTANA_ERRORES_MS,
    );
    this.errores.push(ahora);
    if (this.errores.length < ERRORES_PARA_ALTERNATIVA) return 'ninguna';
    return this.escalar();
  }

  /**
   * Comprobación por plazo: si tras PLAZO_SIN_TESELAS_MS desde que
   * se pidió la fuente activa no hay evidencia positiva de carga, se
   * escala igual que con errores repetidos. Cubre la fuente que no
   * responde ni para dar error (timeout) y la caída en frío. Si ya
   * cargó de verdad, nada.
   */
  comprobarPlazo(): AccionFuente {
    if (this.cargaPositiva) return 'ninguna';
    return this.escalar();
  }

  /** Fallo confirmado por otra vía (p. ej. la exportación). */
  forzarAlternativa(): AccionFuente {
    if (this.proveedor !== 'openfreemap') return 'ninguna';
    return this.escalar();
  }

  private escalar(): AccionFuente {
    this.errores = [];
    this.cargaPositiva = false;
    if (this.proveedor === 'openfreemap') {
      this.proveedor = 'versatiles';
      return 'activar-alternativa';
    }
    if (this.avisoSinMapaDado) return 'ninguna';
    this.avisoSinMapaDado = true;
    return 'avisar-sin-mapa';
  }
}

function hostDe(proveedor: ProveedorMapa): string {
  return proveedor === 'versatiles'
    ? 'tiles.versatiles.org'
    : 'tiles.openfreemap.org';
}

/** ¿El error de MapLibre viene de la fuente de teselas activa? */
export function esErrorDeFuente(
  evento: { sourceId?: string; error?: { message?: string } },
  idFuente: string,
  proveedor: ProveedorMapa,
): boolean {
  if (evento.sourceId === idFuente) return true;
  const mensaje = evento.error?.message ?? '';
  return mensaje.includes(hostDe(proveedor));
}

/**
 * Clasifica el error. Cuando el mensaje o la URL del error están
 * disponibles: el TileJSON de OpenFreeMap es «/planet» a secas (las
 * teselas llevan «/planet/z/x/y») y los glifos van por «/fonts/» o
 * «/assets/glyphs/». Pero si la conexión se rechaza, el error de
 * MapLibre no trae URL; ahí manda el sourceId: en OpenFreeMap las
 * teselas no se piden hasta recibir el TileJSON, así que un error
 * de la fuente sin carga positiva previa solo puede ser el TileJSON
 * (tras cargar, clasificarlo igual es inocuo: cuenta para el umbral
 * como cualquier error). VersaTiles se pide con plantilla directa,
 * sin TileJSON, así que allí todo error sin clasificar es de tesela
 * y manda el umbral de errores o el plazo.
 */
export function clasificarErrorFuente(
  evento: {
    sourceId?: string;
    error?: { message?: string; url?: string };
  },
  proveedor: ProveedorMapa,
  idFuente?: string,
): TipoErrorFuente {
  const mensaje = `${evento.error?.message ?? ''} ${evento.error?.url ?? ''}`;
  if (mensaje.includes('/fonts/') || mensaje.includes('/assets/glyphs/')) {
    return 'glifos';
  }
  if (proveedor === 'openfreemap'
      && (/tiles\.openfreemap\.org\/planet(?![\w/])/.test(mensaje)
        || (idFuente !== undefined && evento.sourceId === idFuente))) {
    return 'metadatos';
  }
  return 'tesela';
}

/**
 * ¿El evento sourcedata prueba que la fuente activa responde?
 * Solo vale la evidencia positiva: una tesela en estado «loaded»,
 * o el TileJSON recibido (sourceDataType «metadata» en OpenFreeMap,
 * que sí va por red; en VersaTiles la plantilla es directa y ese
 * evento no prueba nada). isSourceLoaded y areTilesLoaded() no
 * valen: sin teselas devuelven true por vacuidad.
 */
export function esCargaPositiva(
  evento: {
    sourceId?: string;
    sourceDataType?: string;
    tile?: { state?: string } | null;
  },
  idFuente: string,
  proveedor: ProveedorMapa,
): boolean {
  if (evento.sourceId !== idFuente) return false;
  if (evento.tile?.state === 'loaded') return true;
  return proveedor === 'openfreemap'
    && evento.sourceDataType === 'metadata';
}

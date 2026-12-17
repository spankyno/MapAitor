// MapAitor — punto de entrada y coordinación de la interfaz.
// Principio rector: simplicidad de uso y de apariencia.

import { Map as MapaLibre } from 'maplibre-gl';
import './estilos-ui.css';
import { cajaNota, dibujarAdornos, puntoEnCaja } from './adornos';
import { buscarExacto, buscarLugares } from './buscador';
import type { ResultadoLugar } from './buscador';
import { leerArchivoCapa, limitesCapa } from './capas';
import {
  deltaZoomRueda, desplazamientoPan, superaUmbralArrastre,
} from './controles-mapa';
import type { Estado, Paleta } from './estado';
import {
  autoguardar, decodificarDeUrl, enlaceCompartido, estadoPorDefecto,
  formatearCoordenadas, nuevoId, recuperarAutoguardado, sanearEstado,
} from './estado';
import { ESTILOS, FUENTES_CSS, obtenerEstilo, paletaEfectiva } from './estilos';
import { TAMANOS, descargarBlob, exportarMapa, pixelesSalida } from './exportar';
import { leerFoto } from './fotos';
import { icono, pintarIconos } from './iconos';
import type { NombreIcono } from './iconos';
import {
  DetectorFuente, PLAZO_SIN_TESELAS_MS, clasificarErrorFuente,
  esCargaPositiva, esErrorDeFuente,
} from './fuente-mapa';
import {
  ID_FUENTE_BASE, aplicarDensidad, aplicarOcultos, construirEstiloMapa,
  construirEstiloPlano, registrarPatrones,
} from './mapa';
import { generarQrSvgDataUrl } from './qr';

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;

pintarIconos();

// --- Estado inicial: enlace compartido > autoguardado > por defecto --------
let estado: Estado = estadoPorDefecto();
let recuperado = false;
const codigoUrl = new URLSearchParams(window.location.hash.slice(1)).get('d');
if (codigoUrl) {
  const deUrl = decodificarDeUrl(codigoUrl);
  if (deUrl) estado = deUrl;
} else {
  const guardado = recuperarAutoguardado(window.localStorage);
  if (guardado) {
    estado = guardado;
    recuperado = true;
  }
}

let modoPlano = false;
// Fuente de teselas activa: OpenFreeMap, y solo si deja de responder
// entra VersaTiles (ver fuente-mapa.ts). La exportación y las
// miniaturas usan siempre esta misma fuente.
const detectorFuente = new DetectorFuente();
let temporizadorFuente: number | undefined;
let bloqueado = false;
let colocandoNota = false;
let temporizadorGuardado: number | undefined;
let avisoSinFotosMostrado = false;

function mensaje(texto: string, ok = false): void {
  const toast = document.createElement('div');
  toast.className = `toast${ok ? ' ok' : ''}`;
  toast.innerHTML = icono(ok ? 'check' : 'nota');
  const span = document.createElement('span');
  span.textContent = texto;
  toast.appendChild(span);
  $('toasts').appendChild(toast);
  window.setTimeout(() => {
    toast.classList.add('saliendo');
    window.setTimeout(() => toast.remove(), 280);
  }, ok ? 4200 : 6500);
}

function programarAutoguardado(): void {
  window.clearTimeout(temporizadorGuardado);
  temporizadorGuardado = window.setTimeout(() => {
    const resultado = autoguardar(estado, window.localStorage);
    if (resultado.sinFotos && !avisoSinFotosMostrado) {
      avisoSinFotosMostrado = true;
      mensaje('Diseño guardado en este navegador sin las fotos (ocupan demasiado). Guarda el proyecto como archivo para conservarlo todo.');
    }
  }, 600);
}

function cambiado(): void {
  programarAutoguardado();
  actualizarCajetinPrevia();
  actualizarEstadoMapa();
  if (!$('panel-compartir').hidden) actualizarPanelCompartir();
}

// --- Mapa -------------------------------------------------------------------

const mapa = new MapaLibre({
  container: 'mapa',
  style: construirEstiloMapa(
    obtenerEstilo(estado.estiloId),
    paletaEfectiva(obtenerEstilo(estado.estiloId), estado.paletaPersonalizada),
    estado.ocultar,
    estado.densidad,
    detectorFuente.proveedor,
  ),
  center: estado.centro,
  zoom: estado.zoom,
  bearing: estado.rotacion,
  attributionControl: false,
  preserveDrawingBuffer: true, // para miniaturas de estilo
  fadeDuration: 150,
});
registrarPatrones(mapa);
mapa.touchZoomRotate.disableRotation();
// Pan y zoom con rueda PROPIOS sobre #mapa-zona (ver controles-mapa.ts):
// en producción los handlers nativos de MapLibre no recibían el puntero
// y no se podía desplazar el mapa ni hacer zoom con la rueda. Se
// desactivan los nativos equivalentes para que nunca haya doble
// desplazamiento ni doble zoom si en algún navegador sí recibieran
// eventos. Doble clic y teclado se mantienen (también hay doble clic
// propio sobre la zona, por si el nativo tampoco recibiera el puntero).
mapa.dragPan.disable();
mapa.scrollZoom.disable();
mapa.doubleClickZoom.disable();
mapa.keyboard.enable();

const lienzoAdornos = $<HTMLCanvasElement>('adornos');
let notaResaltadaId: string | null = null;

function redibujarAdornos(): void {
  const contenedor = $('mapa-zona');
  const dpr = window.devicePixelRatio || 1;
  const ancho = contenedor.clientWidth;
  const alto = contenedor.clientHeight;
  if (ancho === 0 || alto === 0) return;
  // El lienzo se dimensiona en píxeles de dispositivo para nitidez, pero
  // su tamaño CSS es exactamente el del contenedor (ver estilos-ui.css).
  // Sin ese tamaño CSS, con escala de pantalla distinta de 100 % el
  // navegador mostraba el lienzo más grande que el mapa y las capas
  // (GPX, fotos, notas) quedaban desplazadas y no cuadraban al hacer zoom.
  const anchoPx = Math.round(ancho * dpr);
  const altoPx = Math.round(alto * dpr);
  if (lienzoAdornos.width !== anchoPx || lienzoAdornos.height !== altoPx) {
    lienzoAdornos.width = anchoPx;
    lienzoAdornos.height = altoPx;
  }
  lienzoAdornos.style.width = `${ancho}px`;
  lienzoAdornos.style.height = `${alto}px`;
  const ctx = lienzoAdornos.getContext('2d')!;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, ancho, alto);
  const estilo = obtenerEstilo(estado.estiloId);
  dibujarAdornos(ctx, estado, (lng, lat) => mapa.project([lng, lat]), {
    escala: 1,
    estilo: { ...estilo, paleta: paletaEfectiva(estilo, estado.paletaPersonalizada) },
    alCargarFoto: redibujarAdornos,
    notaResaltadaId,
  });
}

let redibujoPendiente = false;
function programarRedibujo(): void {
  if (redibujoPendiente) return;
  redibujoPendiente = true;
  requestAnimationFrame(() => {
    redibujoPendiente = false;
    redibujarAdornos();
  });
}

let estiloPendiente = false;

function aplicarEstiloActual(forzar = false): void {
  const estilo = obtenerEstilo(estado.estiloId);
  if (!forzar && !mapa.isStyleLoaded()) {
    // Aplicar cambios con el estilo a medio cargar provoca el aviso
    // «Unable to perform style diff» de MapLibre: se espera a que cargue
    // y se aplica entonces el estado más reciente, una sola vez.
    if (!estiloPendiente) {
      estiloPendiente = true;
      mapa.once('styledata', () => {
        estiloPendiente = false;
        aplicarEstiloActual();
      });
    }
  } else {
    mapa.setStyle(
      modoPlano
        ? construirEstiloPlano(detectorFuente.proveedor)
        : construirEstiloMapa(
            estilo,
            paletaEfectiva(estilo, estado.paletaPersonalizada),
            estado.ocultar,
            estado.densidad,
            detectorFuente.proveedor,
          ),
      { diff: false },
    );
  }
  document.querySelectorAll('.tarjeta-estilo').forEach((tarjeta) => {
    const activa = (tarjeta as HTMLElement).dataset.estilo === estado.estiloId;
    tarjeta.classList.toggle('activa', activa);
    tarjeta.setAttribute('aria-pressed', String(activa));
  });
  sincronizarPaletaEditor();
  actualizarCajetinPrevia();
}

mapa.on('move', () => {
  const centro = mapa.getCenter();
  estado.centro = [centro.lng, centro.lat];
  estado.zoom = mapa.getZoom();
  estado.rotacion = mapa.getBearing();
  programarRedibujo();
  actualizarEstadoMapa();
  sincronizarRotacion();
});
mapa.on('moveend', () => {
  cambiado();
  programarMiniaturas();
});
mapa.on('resize', redibujarAdornos);
// Redibujo garantizado en cualquier cambio de cámara, no solo en move.
mapa.on('zoom', programarRedibujo);
mapa.on('rotate', programarRedibujo);
mapa.on('pitch', programarRedibujo);
mapa.on('load', () => {
  redibujarAdornos();
  programarMiniaturas();
});

// --- Blindaje de la fuente de mapas -------------------------------------
// Si OpenFreeMap deja de responder (errores repetidos de teselas, el
// TileJSON inicial caído o ninguna carga positiva en un plazo
// razonable), entra VersaTiles con un aviso discreto sobre el mapa,
// fuera del póster exportado. No se vuelve atrás en la misma sesión;
// al recargar se reintenta primero con OpenFreeMap. Si también falla
// la alternativa, se avisa claro. La carga solo se da por buena con
// evidencia positiva (TileJSON o tesela «loaded»): areTilesLoaded()
// devuelve true sin teselas y enmascaraba la caída en frío.

function mostrarAvisoFuente(texto: string): void {
  const aviso = $('aviso-fuente');
  aviso.textContent = texto;
  aviso.hidden = false;
}

function actuarSegunFuente(accion: string): void {
  if (accion === 'activar-alternativa') {
    mostrarAvisoFuente(
      'OpenFreeMap no responde; usando fuente de mapas alternativa.',
    );
    // Forzar: el estilo anterior puede no llegar a cargar nunca.
    aplicarEstiloActual(true);
    programarComprobacionFuente();
    programarMiniaturas();
  } else if (accion === 'avisar-sin-mapa') {
    mostrarAvisoFuente(
      'No se ha podido cargar el mapa base. Comprueba tu conexión y recarga la página para reintentarlo.',
    );
  }
}

function programarComprobacionFuente(): void {
  window.clearTimeout(temporizadorFuente);
  temporizadorFuente = window.setTimeout(() => {
    actuarSegunFuente(detectorFuente.comprobarPlazo());
  }, PLAZO_SIN_TESELAS_MS);
}
programarComprobacionFuente();

mapa.on('error', (evento) => {
  if (!esErrorDeFuente(evento, ID_FUENTE_BASE, detectorFuente.proveedor)) return;
  const tipo = clasificarErrorFuente(evento, detectorFuente.proveedor, ID_FUENTE_BASE);
  actuarSegunFuente(detectorFuente.registrarError(Date.now(), tipo));
});
mapa.on('sourcedata', (evento) => {
  if (esCargaPositiva(evento, ID_FUENTE_BASE, detectorFuente.proveedor)) {
    detectorFuente.registrarCarga();
  }
});
mapa.on('click', (evento) => {
  if (!colocandoNota) return;
  colocandoNota = false;
  $('colocando-nota').hidden = true;
  estado.notas.push({
    id: nuevoId('nota'),
    texto: 'Mi nota',
    lng: evento.lngLat.lng,
    lat: evento.lngLat.lat,
    tamano: 22,
    color: '#33302a',
  });
  renderizarListas();
  redibujarAdornos();
  cambiado();
  mensaje('Nota colocada. Arrástrala para moverla y edita su texto en la pestaña Capas.', true);
});
document.addEventListener('keydown', (evento) => {
  if (evento.key === 'Escape' && colocandoNota) {
    colocandoNota = false;
    $('colocando-nota').hidden = true;
  }
});


// --- Mover notas arrastrando -------------------------------------------------
// Las notas se dibujan en el lienzo de adornos; el arrastre se detecta
// sobre la zona del mapa y desactiva el desplazamiento del mapa mientras
// dura, para que no se muevan las dos cosas a la vez.

function notaEnPunto(x: number, y: number) {
  const ctx = lienzoAdornos.getContext('2d')!;
  for (let i = estado.notas.length - 1; i >= 0; i -= 1) {
    const nota = estado.notas[i];
    const p = mapa.project([nota.lng, nota.lat]);
    ctx.font = `${nota.tamano}px ${FUENTES_CSS.manuscrita}`;
    const caja = cajaNota(p, ctx.measureText(nota.texto).width, nota.tamano);
    if (puntoEnCaja(caja, x, y)) return nota;
  }
  return null;
}

let notaArrastrada: (typeof estado.notas)[number] | null = null;
let desplazamientoAgarre = { x: 0, y: 0 };
const zonaMapa = $('mapa-zona');

// Blindaje de capas por JS inline: aunque el CSS servido sea antiguo o
// no coincida, ninguna capa superpuesta intercepta el puntero y la zona
// muestra cursor de agarre. El CSS correcto se mantiene igualmente.
for (const id of ['adornos', 'credito', 'colocando-nota']) {
  $(id).style.pointerEvents = 'none';
}
zonaMapa.style.cursor = 'grab';
zonaMapa.style.touchAction = 'none';

function cursorZona(): void {
  zonaMapa.style.cursor = bloqueado ? 'default' : 'grab';
}

// --- Pan propio y arrastre de notas -----------------------------------------
// Un solo pointerdown decide: si hay nota bajo el cursor se mueve la
// nota; si no, se desplaza el mapa siguiendo el cursor 1:1.

let panCandidato: {
  pointerId: number; inicioX: number; inicioY: number;
  ultimoX: number; ultimoY: number; activo: boolean;
} | null = null;

zonaMapa.addEventListener('pointerdown', (evento) => {
  if (colocandoNota || bloqueado || evento.button !== 0) return;
  const rect = zonaMapa.getBoundingClientRect();
  const x = evento.clientX - rect.left;
  const y = evento.clientY - rect.top;
  const nota = notaEnPunto(x, y);
  evento.preventDefault();
  zonaMapa.setPointerCapture?.(evento.pointerId);
  if (nota) {
    const centro = mapa.project([nota.lng, nota.lat]);
    // Se conserva el punto exacto de agarre: la nota no salta al cursor.
    desplazamientoAgarre = { x: x - centro.x, y: y - centro.y };
    notaArrastrada = nota;
    notaResaltadaId = nota.id;
    zonaMapa.classList.add('arrastrando-nota');
    zonaMapa.style.cursor = 'grabbing';
    redibujarAdornos();
    return;
  }
  panCandidato = {
    pointerId: evento.pointerId,
    inicioX: evento.clientX, inicioY: evento.clientY,
    ultimoX: evento.clientX, ultimoY: evento.clientY,
    activo: false,
  };
});

zonaMapa.addEventListener('pointermove', (evento) => {
  if (!panCandidato || evento.pointerId !== panCandidato.pointerId) return;
  if (bloqueado || colocandoNota) return;
  const dxTotal = evento.clientX - panCandidato.inicioX;
  const dyTotal = evento.clientY - panCandidato.inicioY;
  if (!panCandidato.activo) {
    // Umbral pequeño: un clic no desplaza; al superarlo se aplica todo
    // el recorrido desde el inicio para que no se sienta perezoso.
    if (!superaUmbralArrastre(dxTotal, dyTotal)) return;
    panCandidato.activo = true;
    zonaMapa.classList.add('arrastrando-mapa');
    zonaMapa.style.cursor = 'grabbing';
    mapa.panBy(desplazamientoPan(dxTotal, dyTotal), { duration: 0 });
  } else {
    const dx = evento.clientX - panCandidato.ultimoX;
    const dy = evento.clientY - panCandidato.ultimoY;
    if (dx !== 0 || dy !== 0) {
      mapa.panBy(desplazamientoPan(dx, dy), { duration: 0 });
    }
  }
  panCandidato.ultimoX = evento.clientX;
  panCandidato.ultimoY = evento.clientY;
  evento.preventDefault();
});

function terminarPan(evento: PointerEvent): void {
  if (!panCandidato || evento.pointerId !== panCandidato.pointerId) return;
  const huboPan = panCandidato.activo;
  panCandidato = null;
  zonaMapa.classList.remove('arrastrando-mapa');
  cursorZona();
  if (huboPan) cambiado(); // autoguardado con el nuevo encuadre
}
zonaMapa.addEventListener('pointerup', terminarPan);
zonaMapa.addEventListener('pointercancel', terminarPan);

// --- Zoom con rueda propio, centrado en el cursor ----------------------------

zonaMapa.addEventListener('wheel', (evento) => {
  evento.preventDefault(); // ni zoom de página ni desplazamiento
  if (bloqueado) return;
  const delta = deltaZoomRueda(evento.deltaY, evento.deltaMode);
  if (delta === 0) return;
  const rect = zonaMapa.getBoundingClientRect();
  const lngLat = mapa.unproject([
    evento.clientX - rect.left,
    evento.clientY - rect.top,
  ]);
  mapa.jumpTo({ zoom: mapa.getZoom() + delta, around: lngLat });
}, { passive: false });

// Doble clic propio para acercar sobre el punto pulsado (Mayús aleja),
// sin depender de que el handler nativo reciba el puntero.
zonaMapa.addEventListener('dblclick', (evento) => {
  if (bloqueado || colocandoNota) return;
  evento.preventDefault();
  const rect = zonaMapa.getBoundingClientRect();
  const lngLat = mapa.unproject([
    evento.clientX - rect.left,
    evento.clientY - rect.top,
  ]);
  mapa.easeTo({
    zoom: mapa.getZoom() + (evento.shiftKey ? -1 : 1),
    around: lngLat,
    duration: 300,
  });
});

// Colocar nota con clic sobre la zona, sin depender del clic interno de
// MapLibre. Si el clic interno también llega, el primero en ejecutarse
// pone colocandoNota a false y el otro no hace nada: una sola nota.
zonaMapa.addEventListener('click', (evento) => {
  if (!colocandoNota) return;
  colocandoNota = false;
  $('colocando-nota').hidden = true;
  const rect = zonaMapa.getBoundingClientRect();
  const lngLat = mapa.unproject([
    evento.clientX - rect.left,
    evento.clientY - rect.top,
  ]);
  estado.notas.push({
    id: nuevoId('nota'),
    texto: 'Mi nota',
    lng: lngLat.lng,
    lat: lngLat.lat,
    tamano: 22,
    color: '#33302a',
  });
  renderizarListas();
  redibujarAdornos();
  cambiado();
  mensaje('Nota colocada. Arrástrala para moverla y edita su texto en la pestaña Capas.', true);
});

window.addEventListener('pointermove', (evento) => {
  const rect = zonaMapa.getBoundingClientRect();
  const x = evento.clientX - rect.left;
  const y = evento.clientY - rect.top;
  if (notaArrastrada) {
    const lngLat = mapa.unproject([
      x - desplazamientoAgarre.x,
      y - desplazamientoAgarre.y,
    ]);
    notaArrastrada.lng = lngLat.lng;
    notaArrastrada.lat = lngLat.lat;
    programarRedibujo();
    return;
  }
  // Resalte con asa y cursor de agarre al pasar sobre una nota.
  if (!colocandoNota && !bloqueado && x >= 0 && y >= 0 && x <= rect.width && y <= rect.height) {
    const nota = notaEnPunto(x, y);
    zonaMapa.classList.toggle('sobre-nota', nota !== null);
    const nuevoId = nota?.id ?? null;
    if (nuevoId !== notaResaltadaId) {
      notaResaltadaId = nuevoId;
      programarRedibujo();
    }
  } else if (notaResaltadaId !== null) {
    notaResaltadaId = null;
    zonaMapa.classList.remove('sobre-nota');
    programarRedibujo();
  }
});

function terminarArrastreNota(): void {
  if (!notaArrastrada) return;
  notaArrastrada = null;
  zonaMapa.classList.remove('arrastrando-nota');
  cursorZona();
  redibujarAdornos();
  cambiado(); // autoguardado, enlace y exportación ya llevan la nueva posición
}
window.addEventListener('pointerup', terminarArrastreNota);
window.addEventListener('pointercancel', terminarArrastreNota);

// --- Miniaturas de estilo sobre el encuadre actual (mejora 9) ---------------

let temporizadorMiniaturas: number | undefined;
let miniaturasPendientes = true;

function programarMiniaturas(): void {
  miniaturasPendientes = true;
  window.clearTimeout(temporizadorMiniaturas);
  temporizadorMiniaturas = window.setTimeout(generarMiniaturas, 700);
}

function generarMiniaturas(): void {
  if (!miniaturasPendientes) return;
  if ($('panel-estilo').hidden) return; // se generan al abrir la pestaña
  const origen = mapa.getCanvas();
  if (origen.width === 0) return;
  miniaturasPendientes = false;
  for (const estilo of ESTILOS) {
    const lienzo = document.querySelector<HTMLCanvasElement>(
      `.tarjeta-estilo[data-estilo="${estilo.id}"] canvas`,
    );
    if (!lienzo) continue;
    const ctx = lienzo.getContext('2d')!;
    ctx.filter = estilo.filtroMiniatura;
    // Recorte central del encuadre actual, con la proporción de la miniatura.
    const proporcion = lienzo.width / lienzo.height;
    let w = origen.width;
    let h = w / proporcion;
    if (h > origen.height) {
      h = origen.height;
      w = h * proporcion;
    }
    ctx.drawImage(
      origen,
      (origen.width - w) / 2, (origen.height - h) / 2, w, h,
      0, 0, lienzo.width, lienzo.height,
    );
    ctx.filter = 'none';
    ctx.fillStyle = estilo.tinteMiniatura;
    ctx.fillRect(0, 0, lienzo.width, lienzo.height);
  }
}

// --- Pestañas -----------------------------------------------------------------

const PESTANAS = ['lugar', 'estilo', 'capas', 'salida'] as const;

function activarPestana(nombre: string): void {
  document.querySelectorAll('#pestanas button').forEach((b) => {
    const activa = (b as HTMLElement).dataset.pestana === nombre;
    b.classList.toggle('activa', activa);
    b.setAttribute('aria-selected', String(activa));
  });
  for (const panel of PESTANAS) {
    $(`panel-${panel}`).hidden = panel !== nombre;
  }
  if (nombre === 'estilo') generarMiniaturas();
}

document.querySelectorAll('#pestanas button').forEach((boton) => {
  boton.addEventListener('click', () =>
    activarPestana((boton as HTMLElement).dataset.pestana!));
});

// Atajos discretos: «/» busca, 1–4 cambia de pestaña, Esc cierra compartir.
document.addEventListener('keydown', (evento) => {
  const destino = evento.target as HTMLElement;
  const escribiendo =
    destino instanceof HTMLInputElement ||
    destino instanceof HTMLTextAreaElement ||
    destino instanceof HTMLSelectElement ||
    destino.isContentEditable;
  if (evento.key === 'Escape') {
    cerrarPanelCompartir();
    return;
  }
  if (escribiendo || evento.metaKey || evento.ctrlKey || evento.altKey) return;
  if (evento.key === '/') {
    evento.preventDefault();
    entradaBuscar.focus();
    entradaBuscar.select();
  } else if (['1', '2', '3', '4'].includes(evento.key)) {
    activarPestana(PESTANAS[Number(evento.key) - 1]);
  }
});

// --- Buscador de lugares -----------------------------------------------------
// Autocompletado con Open-Meteo; búsqueda exacta de calles con Nominatim
// solo al pulsar Intro (su política prohíbe el autocompletado).
// Photon dejó de responder desde el navegador (403 sin CORS).

let temporizadorBusqueda: number | undefined;
let busquedaEnCurso = 0;

function mostrarResultados(resultados: ResultadoLugar[], aviso?: string): void {
  const lista = $('buscar-resultados');
  lista.innerHTML = '';
  for (const resultado of resultados) {
    const li = document.createElement('li');
    li.innerHTML = icono('lugar');
    const textos = document.createElement('span');
    const fuerte = document.createElement('span');
    fuerte.textContent = resultado.nombre;
    const pequeno = document.createElement('small');
    pequeno.textContent = resultado.detalle;
    textos.append(fuerte, pequeno);
    li.appendChild(textos);
    li.addEventListener('click', () => irALugar(resultado));
    lista.appendChild(li);
  }
  if (aviso) {
    const li = document.createElement('li');
    li.className = 'buscar-aviso';
    li.textContent = aviso;
    lista.appendChild(li);
  }
  lista.hidden = resultados.length === 0 && !aviso;
}

async function ejecutarBusqueda(texto: string, exacta: boolean): Promise<void> {
  const id = ++busquedaEnCurso;
  $('buscador').classList.add('buscando');
  try {
    const resultados = exacta ? await buscarExacto(texto) : await buscarLugares(texto);
    if (id !== busquedaEnCurso) return; // llegó una búsqueda más reciente
    if (resultados.length === 0) {
      mostrarResultados([], exacta
        ? `Sin resultados para «${texto}». Prueba con la ciudad o el pueblo más cercano.`
        : `Sin lugares para «${texto}». Pulsa Intro para buscar calles y lugares exactos.`);
    } else {
      mostrarResultados(resultados, exacta
        ? undefined
        : '¿Buscas una calle o un lugar concreto? Pulsa Intro.');
    }
  } catch {
    if (id !== busquedaEnCurso) return;
    mostrarResultados([], 'El buscador no responde ahora mismo. Comprueba tu conexión e inténtalo de nuevo.');
    mensaje('El buscador no responde ahora mismo. Inténtalo de nuevo en un momento.');
  } finally {
    if (id === busquedaEnCurso) $('buscador').classList.remove('buscando');
  }
}

function irALugar(resultado: ResultadoLugar): void {
  estado.lugar = resultado.nombre;
  if (!estado.salida.titulo || estado.salida.titulo === 'BURGOS') {
    estado.salida.titulo = resultado.nombre.toUpperCase();
    $<HTMLInputElement>('salida-titulo').value = estado.salida.titulo;
  }
  if (resultado.extension) {
    const [oeste, norte, este, sur] = resultado.extension;
    mapa.fitBounds([[oeste, sur], [este, norte]], { padding: 30, duration: 900, maxZoom: 15 });
  } else {
    mapa.flyTo({ center: [resultado.lng, resultado.lat], zoom: resultado.zoom ?? 13, duration: 900 });
  }
  $('buscar-resultados').hidden = true;
  cambiado();
}

const entradaBuscar = $<HTMLInputElement>('buscar');
entradaBuscar.addEventListener('input', () => {
  window.clearTimeout(temporizadorBusqueda);
  const texto = entradaBuscar.value.trim();
  if (texto.length < 3) {
    busquedaEnCurso += 1;
    $('buscar-resultados').hidden = true;
    return;
  }
  temporizadorBusqueda = window.setTimeout(() => void ejecutarBusqueda(texto, false), 300);
});
entradaBuscar.addEventListener('keydown', (evento) => {
  if (evento.key !== 'Enter') return;
  evento.preventDefault();
  window.clearTimeout(temporizadorBusqueda);
  const texto = entradaBuscar.value.trim();
  if (texto.length >= 2) void ejecutarBusqueda(texto, true);
});
document.addEventListener('click', (evento) => {
  if (!(evento.target as HTMLElement).closest('#buscador')) {
    $('buscar-resultados').hidden = true;
  }
});

// Lugares de ejemplo.
const EJEMPLOS: ResultadoLugar[] = [
  { nombre: 'Burgos', detalle: '', lng: -3.6812, lat: 42.3448 },
  { nombre: 'Madrid', detalle: '', lng: -3.7038, lat: 40.4168 },
  { nombre: 'Barcelona', detalle: '', lng: 2.1734, lat: 41.3851 },
  { nombre: 'Sevilla', detalle: '', lng: -5.9845, lat: 37.3891 },
  { nombre: 'Santiago de Compostela', detalle: '', lng: -8.5457, lat: 42.8805 },
  { nombre: 'Picos de Europa', detalle: '', lng: -4.8422, lat: 43.1876 },
  { nombre: 'Valencia', detalle: '', lng: -0.3763, lat: 39.4699 },
  { nombre: 'Bilbao', detalle: '', lng: -2.935, lat: 43.263 },
];
for (const ejemplo of EJEMPLOS) {
  const boton = document.createElement('button');
  boton.type = 'button';
  boton.innerHTML = icono('lugar');
  boton.appendChild(document.createTextNode(ejemplo.nombre));
  boton.addEventListener('click', () => irALugar(ejemplo));
  $('lugares-ejemplo').appendChild(boton);
}

$('btn-mi-ubicacion').addEventListener('click', () => {
  if (!navigator.geolocation) {
    mensaje('Este navegador no ofrece geolocalización.');
    return;
  }
  navigator.geolocation.getCurrentPosition(
    (posicion) => {
      mapa.flyTo({
        center: [posicion.coords.longitude, posicion.coords.latitude],
        zoom: 14, duration: 900,
      });
    },
    () => mensaje('No se ha podido obtener tu ubicación.'),
  );
});

// --- Barra del mapa -----------------------------------------------------------

$('btn-acercar').addEventListener('click', () => mapa.zoomIn());
$('btn-alejar').addEventListener('click', () => mapa.zoomOut());
$('btn-enderezar').addEventListener('click', () => mapa.easeTo({ bearing: 0 }));
$('btn-bloquear').addEventListener('click', (evento) => {
  bloqueado = !bloqueado;
  const boton = evento.currentTarget as HTMLButtonElement;
  boton.setAttribute('aria-pressed', String(bloqueado));
  $('texto-bloquear').textContent = bloqueado ? 'Desbloquear' : 'Bloquear';
  $('icono-bloquear').innerHTML = icono(bloqueado ? 'candado' : 'candadoAbierto');
  // El pan y la rueda propios consultan `bloqueado` en cada evento;
  // del teclado nativo se encarga MapLibre. Los handlers nativos de
  // pan/rueda/doble clic quedan siempre desactivados (control propio).
  if (bloqueado) {
    mapa.keyboard.disable();
  } else {
    mapa.keyboard.enable();
  }
  cursorZona();
});
$('btn-plano').addEventListener('click', (evento) => {
  modoPlano = !modoPlano;
  const boton = evento.currentTarget as HTMLButtonElement;
  boton.setAttribute('aria-pressed', String(modoPlano));
  $('texto-plano').textContent = modoPlano ? 'Mapa dibujado' : 'Mapa plano';
  aplicarEstiloActual();
});

const entradaRotacion = $<HTMLInputElement>('rotacion');
function sincronizarRotacion(): void {
  const grados = Math.round(((estado.rotacion + 180) % 360) - 180);
  entradaRotacion.value = String(grados);
  $('rotacion-valor').textContent = `${grados}°`;
  ($('cajetin-brujula') as HTMLElement).style.transform = `rotate(${-estado.rotacion}deg)`;
}
entradaRotacion.addEventListener('input', () => {
  mapa.setBearing(Number(entradaRotacion.value));
});

function actualizarEstadoMapa(): void {
  const { ancho, alto } = pixelesSalida(estado);
  $('estado-mapa').textContent =
    `${formatearCoordenadas(estado.centro[0], estado.centro[1])} · ${ancho} × ${alto} px`;
}

// --- Ocultar elementos y densidad (mejora 10) --------------------------------

const interruptoresOcultar: [string, keyof Estado['ocultar']][] = [
  ['ocultar-edificios', 'edificios'],
  ['ocultar-calles', 'callesMenores'],
  ['ocultar-etiquetas', 'etiquetas'],
  ['ocultar-pois', 'pois'],
];
for (const [id, clave] of interruptoresOcultar) {
  const entrada = $<HTMLInputElement>(id);
  entrada.checked = estado.ocultar[clave];
  entrada.addEventListener('change', () => {
    estado.ocultar[clave] = entrada.checked;
    if (!modoPlano) aplicarOcultos(mapa, estado.ocultar);
    cambiado();
  });
}
const selectorDensidad = $<HTMLSelectElement>('densidad');
selectorDensidad.value = estado.densidad;
selectorDensidad.addEventListener('change', () => {
  estado.densidad = selectorDensidad.value as Estado['densidad'];
  aplicarDensidad(mapa, estado.densidad);
  cambiado();
});

// --- Estilos ------------------------------------------------------------------

const rejilla = $('rejilla-estilos');
for (const estilo of ESTILOS) {
  const boton = document.createElement('button');
  boton.type = 'button';
  boton.className = 'tarjeta-estilo';
  boton.dataset.estilo = estilo.id;
  const lienzo = document.createElement('canvas');
  lienzo.width = 240;
  lienzo.height = 150;
  const nombre = document.createElement('span');
  nombre.textContent = estilo.nombre;
  const marca = document.createElement('span');
  marca.className = 'marca-check';
  marca.innerHTML = icono('check');
  boton.title = `Aplicar el estilo ${estilo.nombre}`;
  boton.append(lienzo, nombre, marca);
  boton.addEventListener('click', () => {
    estado.estiloId = estilo.id;
    modoPlano = false;
    $('btn-plano').setAttribute('aria-pressed', 'false');
    $('texto-plano').textContent = 'Mapa plano';
    aplicarEstiloActual();
    redibujarAdornos();
    cambiado();
  });
  rejilla.appendChild(boton);
}

const entradaAspereza = $<HTMLInputElement>('aspereza');
entradaAspereza.value = String(estado.aspereza);
$('aspereza-valor').textContent = estado.aspereza.toFixed(1);
entradaAspereza.addEventListener('input', () => {
  estado.aspereza = Number(entradaAspereza.value);
  $('aspereza-valor').textContent = estado.aspereza.toFixed(1);
  redibujarAdornos();
  cambiado();
});

const CLAVES_PALETA: [keyof Paleta, string][] = [
  ['fondo', 'Fondo'], ['agua', 'Agua'], ['parque', 'Parques'], ['bosque', 'Bosques'],
  ['edificio', 'Edificios'], ['calle', 'Calles'], ['callePrincipal', 'Calles principales'],
  ['etiqueta', 'Etiquetas'],
];
const editorPaleta = $('paleta-editor');
const entradasPaleta = new Map<keyof Paleta, HTMLInputElement>();
for (const [clave, etiqueta] of CLAVES_PALETA) {
  const label = document.createElement('label');
  const entrada = document.createElement('input');
  entrada.type = 'color';
  entrada.addEventListener('input', () => {
    estado.paletaPersonalizada[clave] = entrada.value;
    aplicarEstiloActual();
    redibujarAdornos();
    cambiado();
  });
  label.append(entrada, document.createTextNode(etiqueta));
  editorPaleta.appendChild(label);
  entradasPaleta.set(clave, entrada);
}
function sincronizarPaletaEditor(): void {
  const paleta = paletaEfectiva(obtenerEstilo(estado.estiloId), estado.paletaPersonalizada);
  for (const [clave] of CLAVES_PALETA) {
    entradasPaleta.get(clave)!.value = paleta[clave];
  }
}
$('btn-restablecer-paleta').addEventListener('click', () => {
  estado.paletaPersonalizada = {};
  aplicarEstiloActual();
  redibujarAdornos();
  cambiado();
});

// --- Capas, fotos y notas -----------------------------------------------------

function botonMini(nombreIcono: NombreIcono, titulo: string, accion: () => void): HTMLButtonElement {
  const boton = document.createElement('button');
  boton.type = 'button';
  boton.className = 'mini';
  boton.innerHTML = icono(nombreIcono);
  boton.title = titulo;
  boton.setAttribute('aria-label', titulo);
  boton.addEventListener('click', accion);
  return boton;
}

function renderizarListas(): void {
  const listaCapas = $('lista-capas');
  listaCapas.innerHTML = '';
  if (estado.capas.length === 0) {
    listaCapas.innerHTML =
      `<div class="vacio">${icono('ruta')}<p>Todavía no hay capas.<br>Añade un GPX de tu última ruta y míralo sobre el mapa.</p></div>`;
  }
  estado.capas.forEach((capa, indice) => {
    const caja = document.createElement('div');
    caja.className = `elemento${capa.visible ? '' : ' oculto'}`;
    const cabecera = document.createElement('div');
    cabecera.className = 'elemento-cabecera';
    const nombre = document.createElement('input');
    nombre.type = 'text';
    nombre.value = capa.nombre;
    nombre.setAttribute('aria-label', 'Nombre de la capa');
    nombre.addEventListener('change', () => {
      capa.nombre = nombre.value.trim() || capa.nombre;
      cambiado();
    });
    cabecera.append(
      nombre,
      botonMini(capa.visible ? 'ojo' : 'ojoCerrado', capa.visible ? 'Ocultar la capa' : 'Mostrar la capa', () => {
        capa.visible = !capa.visible;
        renderizarListas(); redibujarAdornos(); cambiado();
      }),
      botonMini('encuadrar', 'Encuadrar el mapa a esta capa', () => {
        const limites = limitesCapa(capa);
        if (limites) {
          mapa.fitBounds(
            [[limites[0], limites[1]], [limites[2], limites[3]]],
            { padding: 50, duration: 800 },
          );
        }
      }),
      botonMini('papelera', 'Eliminar la capa', () => {
        estado.capas.splice(indice, 1);
        renderizarListas(); redibujarAdornos(); cambiado();
      }),
    );
    const controles = document.createElement('div');
    controles.className = 'controles';
    const color = document.createElement('input');
    color.type = 'color';
    color.value = capa.color;
    color.title = 'Color de la línea';
    color.addEventListener('input', () => {
      capa.color = color.value;
      redibujarAdornos(); cambiado();
    });
    const grosor = document.createElement('input');
    grosor.type = 'range'; grosor.min = '1'; grosor.max = '9'; grosor.step = '0.5';
    grosor.value = String(capa.grosor);
    grosor.title = 'Grosor';
    grosor.addEventListener('input', () => {
      capa.grosor = Number(grosor.value);
      redibujarAdornos(); cambiado();
    });
    const opacidad = document.createElement('input');
    opacidad.type = 'range'; opacidad.min = '0.15'; opacidad.max = '1'; opacidad.step = '0.05';
    opacidad.value = String(capa.opacidad);
    opacidad.title = 'Opacidad';
    opacidad.addEventListener('input', () => {
      capa.opacidad = Number(opacidad.value);
      redibujarAdornos(); cambiado();
    });
    controles.append(
      etiquetaControl('Color', color),
      etiquetaControl('Grosor', grosor),
      etiquetaControl('Opacidad', opacidad),
      botonMini('subir', 'Dibujar más arriba', () => moverCapa(indice, 1)),
      botonMini('bajar', 'Dibujar más abajo', () => moverCapa(indice, -1)),
    );
    caja.append(cabecera, controles);
    listaCapas.appendChild(caja);
  });

  // Fotos
  $('seccion-fotos').hidden = estado.fotos.length === 0;
  const listaFotos = $('lista-fotos');
  listaFotos.innerHTML = '';
  estado.fotos.forEach((foto, indice) => {
    const caja = document.createElement('div');
    caja.className = `elemento${foto.visible ? '' : ' oculto'}`;
    const cabecera = document.createElement('div');
    cabecera.className = 'elemento-cabecera';
    const img = document.createElement('img');
    img.className = 'miniatura';
    img.src = foto.miniatura;
    img.alt = '';
    const nombre = document.createElement('span');
    nombre.textContent = foto.nombre;
    nombre.style.flex = '1';
    cabecera.append(
      img, nombre,
      botonMini(foto.visible ? 'ojo' : 'ojoCerrado', foto.visible ? 'Ocultar la foto' : 'Mostrar la foto', () => {
        foto.visible = !foto.visible;
        renderizarListas(); redibujarAdornos(); cambiado();
      }),
      botonMini('papelera', 'Quitar la foto', () => {
        estado.fotos.splice(indice, 1);
        renderizarListas(); redibujarAdornos(); cambiado();
      }),
    );
    caja.appendChild(cabecera);
    listaFotos.appendChild(caja);
  });

  // Notas (mejora 2)
  $('seccion-notas').hidden = estado.notas.length === 0;
  const listaNotas = $('lista-notas');
  listaNotas.innerHTML = '';
  estado.notas.forEach((nota, indice) => {
    const caja = document.createElement('div');
    caja.className = 'elemento';
    const cabecera = document.createElement('div');
    cabecera.className = 'elemento-cabecera';
    const texto = document.createElement('input');
    texto.type = 'text';
    texto.value = nota.texto;
    texto.maxLength = 60;
    texto.setAttribute('aria-label', 'Texto de la nota');
    texto.addEventListener('input', () => {
      nota.texto = texto.value;
      redibujarAdornos(); cambiado();
    });
    cabecera.append(
      texto,
      botonMini('papelera', 'Borrar la nota', () => {
        estado.notas.splice(indice, 1);
        renderizarListas(); redibujarAdornos(); cambiado();
      }),
    );
    const controles = document.createElement('div');
    controles.className = 'controles';
    const color = document.createElement('input');
    color.type = 'color';
    color.value = nota.color;
    color.addEventListener('input', () => {
      nota.color = color.value;
      redibujarAdornos(); cambiado();
    });
    const tamano = document.createElement('input');
    tamano.type = 'range'; tamano.min = '13'; tamano.max = '44'; tamano.step = '1';
    tamano.value = String(nota.tamano);
    tamano.addEventListener('input', () => {
      nota.tamano = Number(tamano.value);
      redibujarAdornos(); cambiado();
    });
    controles.append(etiquetaControl('Color', color), etiquetaControl('Tamaño', tamano));
    caja.append(cabecera, controles);
    listaNotas.appendChild(caja);
  });
}

function etiquetaControl(texto: string, control: HTMLElement): HTMLLabelElement {
  const label = document.createElement('label');
  label.append(document.createTextNode(texto), control);
  return label;
}

function moverCapa(indice: number, direccion: number): void {
  const destino = indice + direccion;
  if (destino < 0 || destino >= estado.capas.length) return;
  const [capa] = estado.capas.splice(indice, 1);
  estado.capas.splice(destino, 0, capa);
  renderizarListas();
  redibujarAdornos();
  cambiado();
}

$('btn-anadir-capa').addEventListener('click', () => $('archivo-capas').click());
$<HTMLInputElement>('archivo-capas').addEventListener('change', async (evento) => {
  const archivos = [...((evento.target as HTMLInputElement).files ?? [])];
  const errores: string[] = [];
  for (const archivo of archivos) {
    try {
      const capa = await leerArchivoCapa(archivo, estado.capas.length);
      estado.capas.push(capa);
    } catch (error) {
      errores.push(error instanceof Error ? error.message : `No se ha podido leer «${archivo.name}».`);
    }
  }
  (evento.target as HTMLInputElement).value = '';
  renderizarListas();
  redibujarAdornos();
  cambiado();
  // Encuadrar la primera capa nueva para verla alineada sobre el mapa.
  const nueva = estado.capas[estado.capas.length - 1];
  if (nueva && errores.length === 0) {
    const limites = limitesCapa(nueva);
    if (limites) {
      mapa.fitBounds(
        [[limites[0], limites[1]], [limites[2], limites[3]]],
        { padding: 50, duration: 800 },
      );
    }
  }
  if (errores.length > 0) mensaje(errores.join(' '));
  else if (archivos.length > 0) mensaje('Capa añadida y encuadrada. Solo se dibuja: no se calcula nada con ella.', true);
});

$('btn-anadir-fotos').addEventListener('click', () => $('archivo-fotos').click());
$<HTMLInputElement>('archivo-fotos').addEventListener('change', async (evento) => {
  const archivos = [...((evento.target as HTMLInputElement).files ?? [])];
  const errores: string[] = [];
  let anadidas = 0;
  for (const archivo of archivos) {
    try {
      estado.fotos.push(await leerFoto(archivo));
      anadidas += 1;
    } catch (error) {
      errores.push(error instanceof Error ? error.message : `No se ha podido leer «${archivo.name}».`);
    }
  }
  (evento.target as HTMLInputElement).value = '';
  renderizarListas();
  redibujarAdornos();
  cambiado();
  if (errores.length > 0) mensaje(errores.join(' '));
  else if (anadidas > 0) mensaje(anadidas === 1 ? 'Foto colocada en su coordenada.' : `${anadidas} fotos colocadas en sus coordenadas.`, true);
});

$('btn-anadir-nota').addEventListener('click', () => {
  colocandoNota = true;
  $('colocando-nota').hidden = false;
});

const entradaFotosTamano = $<HTMLInputElement>('fotos-tamano');
entradaFotosTamano.value = String(estado.fotosTamano);
entradaFotosTamano.addEventListener('input', () => {
  estado.fotosTamano = Number(entradaFotosTamano.value);
  redibujarAdornos();
  cambiado();
});
const selectorFotosMarco = $<HTMLSelectElement>('fotos-marco');
selectorFotosMarco.value = estado.fotosMarco;
selectorFotosMarco.addEventListener('change', () => {
  estado.fotosMarco = selectorFotosMarco.value as Estado['fotosMarco'];
  redibujarAdornos();
  cambiado();
});

// --- Salida y cajetín ----------------------------------------------------------

function actualizarCajetinPrevia(): void {
  const s = estado.salida;
  const estilo = obtenerEstilo(estado.estiloId);
  const paleta = paletaEfectiva(estilo, estado.paletaPersonalizada);
  const cajetin = $('cajetin-previa');
  cajetin.hidden = !s.conCajetin;
  cajetin.classList.toggle('arriba', s.cajetinPosicion === 'superior');
  cajetin.style.background = paleta.fondo;
  cajetin.style.color = paleta.etiqueta;
  cajetin.style.fontFamily = FUENTES_CSS[estilo.fuente];
  $('cajetin-titulo').textContent = s.titulo.trim() || estado.lugar.toUpperCase();
  $('cajetin-subtitulo').textContent = s.subtitulo;
  $('cajetin-subtitulo').hidden = !s.subtitulo.trim();
  $('cajetin-coordenadas').textContent = s.mostrarCoordenadas
    ? formatearCoordenadas(estado.centro[0], estado.centro[1])
    : '';
  $('cajetin-coordenadas').hidden = !s.mostrarCoordenadas;

  const leyenda = $('cajetin-leyenda');
  leyenda.innerHTML = '';
  if (s.mostrarLeyenda) {
    const elementos = estado.capas.filter((c) => c.visible)
      .map((c) => ({ color: c.color, texto: c.nombre }));
    const fotos = estado.fotos.filter((f) => f.visible).length;
    if (fotos > 0) {
      elementos.push({ color: '#d43d2a', texto: fotos === 1 ? '1 foto' : `${fotos} fotos` });
    }
    for (const el of elementos.slice(0, 5)) {
      const fila = document.createElement('div');
      const muestra = document.createElement('span');
      muestra.className = 'muestra';
      muestra.style.background = el.color;
      fila.append(muestra, document.createTextNode(el.texto));
      leyenda.appendChild(fila);
    }
    if (elementos.length > 5) {
      const mas = document.createElement('div');
      mas.textContent = `y ${elementos.length - 5} más…`;
      leyenda.appendChild(mas);
    }
  }
  $('cajetin-brujula').style.display = s.mostrarBrujula ? '' : 'none';
  $('cajetin-escala').style.display = s.mostrarEscala ? '' : 'none';
  $('cajetin-escala').textContent = textoEscalaPrevia();
  const qr = $<HTMLImageElement>('cajetin-qr');
  if (s.mostrarQr) {
    qr.hidden = false;
    generarQrSvgDataUrl(enlaceCompartido(estado, window.location.href))
      .then((url) => { qr.src = url; })
      .catch(() => { qr.hidden = true; });
  } else {
    qr.hidden = true;
  }
  ajustarPoster();
}

function textoEscalaPrevia(): string {
  // Escala aproximada de la vista previa, solo orientativa.
  const metrosPorPixel =
    (156543.03 * Math.cos((estado.centro[1] * Math.PI) / 180)) / 2 ** estado.zoom;
  const candidatos = [50, 100, 200, 500, 1000, 2000, 5000, 10000, 20000, 50000];
  const distancia = candidatos.reduce((mejor, c) =>
    Math.abs(c / metrosPorPixel - 90) < Math.abs(mejor / metrosPorPixel - 90) ? c : mejor,
  candidatos[0]);
  return distancia >= 1000 ? `0 — ${distancia / 1000} km` : `0 — ${distancia} m`;
}

function ajustarPoster(): void {
  const { ancho, alto } = pixelesSalida(estado);
  const zona = $('zona-poster');
  const barra = $('barra-mapa');
  const altoDisponible = zona.clientHeight - barra.clientHeight - 52;
  const anchoDisponible = zona.clientWidth - 56;
  const proporcion = ancho / alto;
  let w = anchoDisponible;
  let h = w / proporcion;
  if (h > altoDisponible) {
    h = altoDisponible;
    w = h * proporcion;
  }
  const poster = $('poster');
  // Sin mínimos que rompan la proporción: el póster se ve siempre con la
  // forma del tamaño elegido (A4 apaisado = horizontal desde el inicio).
  poster.style.width = `${Math.max(200, Math.floor(w))}px`;
  poster.style.height = `${Math.max(140, Math.floor(h))}px`;
  window.setTimeout(() => {
    mapa.resize();
    redibujarAdornos();
  }, 30);
}
window.addEventListener('resize', ajustarPoster);

function sincronizarSalida(): void {
  const s = estado.salida;
  $('modo-cajetin').classList.toggle('activo', s.conCajetin);
  $('modo-solo-mapa').classList.toggle('activo', !s.conCajetin);
  $('opciones-cajetin').style.opacity = s.conCajetin ? '1' : '0.45';
  $<HTMLInputElement>('salida-titulo').value = s.titulo;
  $<HTMLInputElement>('salida-subtitulo').value = s.subtitulo;
  $<HTMLSelectElement>('cajetin-posicion').value = s.cajetinPosicion;
  $<HTMLInputElement>('mostrar-coordenadas').checked = s.mostrarCoordenadas;
  $<HTMLInputElement>('mostrar-leyenda').checked = s.mostrarLeyenda;
  $<HTMLInputElement>('mostrar-brujula').checked = s.mostrarBrujula;
  $<HTMLInputElement>('mostrar-escala').checked = s.mostrarEscala;
  $<HTMLInputElement>('mostrar-qr').checked = s.mostrarQr;
  $<HTMLSelectElement>('salida-tamano').value = s.tamanoId;
  $('tamano-personalizado').hidden = s.tamanoId !== 'personalizado';
  $<HTMLInputElement>('salida-ancho-mm').value = String(s.anchoMm);
  $<HTMLInputElement>('salida-alto-mm').value = String(s.altoMm);
  $<HTMLInputElement>('salida-dpi').value = String(s.dpi);
  $<HTMLSelectElement>('salida-formato').value = s.formato;
  const { ancho, alto } = pixelesSalida(estado);
  $('salida-pixeles').textContent = `Salida: ${ancho} × ${alto} píxeles.`;
}

$('modo-cajetin').addEventListener('click', () => {
  estado.salida.conCajetin = true;
  sincronizarSalida(); cambiado();
});
$('modo-solo-mapa').addEventListener('click', () => {
  estado.salida.conCajetin = false;
  sincronizarSalida(); cambiado();
});

const selectorTamano = $<HTMLSelectElement>('salida-tamano');
for (const tamano of TAMANOS) {
  const opcion = document.createElement('option');
  opcion.value = tamano.id;
  opcion.textContent = tamano.nombre;
  selectorTamano.appendChild(opcion);
}

function enlazarSalida(): void {
  const s = estado.salida;
  $<HTMLInputElement>('salida-titulo').addEventListener('input', (ev) => {
    s.titulo = (ev.target as HTMLInputElement).value; cambiado();
  });
  $<HTMLInputElement>('salida-subtitulo').addEventListener('input', (ev) => {
    s.subtitulo = (ev.target as HTMLInputElement).value; cambiado();
  });
  $<HTMLSelectElement>('cajetin-posicion').addEventListener('change', (ev) => {
    s.cajetinPosicion = (ev.target as HTMLSelectElement).value as 'inferior' | 'superior';
    cambiado();
  });
  const casillas: [string, 'mostrarCoordenadas' | 'mostrarLeyenda' | 'mostrarBrujula' | 'mostrarEscala' | 'mostrarQr'][] = [
    ['mostrar-coordenadas', 'mostrarCoordenadas'],
    ['mostrar-leyenda', 'mostrarLeyenda'],
    ['mostrar-brujula', 'mostrarBrujula'],
    ['mostrar-escala', 'mostrarEscala'],
    ['mostrar-qr', 'mostrarQr'],
  ];
  for (const [id, clave] of casillas) {
    $<HTMLInputElement>(id).addEventListener('change', (ev) => {
      s[clave] = (ev.target as HTMLInputElement).checked;
      cambiado();
    });
  }
  selectorTamano.addEventListener('change', () => {
    s.tamanoId = selectorTamano.value;
    s.tamanoConfirmado = true;
    sincronizarSalida(); cambiado();
  });
  const numericos: [string, 'anchoMm' | 'altoMm' | 'dpi'][] = [
    ['salida-ancho-mm', 'anchoMm'], ['salida-alto-mm', 'altoMm'], ['salida-dpi', 'dpi'],
  ];
  for (const [id, clave] of numericos) {
    $<HTMLInputElement>(id).addEventListener('input', (ev) => {
      const valor = Number((ev.target as HTMLInputElement).value);
      if (Number.isFinite(valor) && valor > 0) {
        s[clave] = valor;
        sincronizarSalida(); cambiado();
      }
    });
  }
  $<HTMLSelectElement>('salida-formato').addEventListener('change', (ev) => {
    s.formato = (ev.target as HTMLSelectElement).value as Estado['salida']['formato'];
    cambiado();
  });
}

$('btn-descargar').addEventListener('click', async (evento) => {
  const boton = evento.currentTarget as HTMLButtonElement;
  boton.disabled = true;
  const contenidoOriginal = boton.innerHTML;
  boton.innerHTML = '<span class="girando"></span><span>Generando tu mapa…</span>';
  try {
    const resultado = await exportarMapa(estado, detectorFuente.proveedor, () => {
      // OpenFreeMap falló durante la exportación y se usó la
      // alternativa: la vista previa pasa también a ella.
      actuarSegunFuente(detectorFuente.forzarAlternativa());
    });
    const nombreBase = (estado.salida.titulo.trim() || estado.lugar || 'mapaitor')
      .toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'mapaitor';
    descargarBlob(resultado.blob, `${nombreBase}.${estado.salida.formato}`);
    mensaje(
      resultado.reducido
        ? `Mapa descargado a ${resultado.ancho} × ${resultado.alto} px (reducido al máximo que admite el navegador).`
        : `Mapa descargado a ${resultado.ancho} × ${resultado.alto} px.`,
      true,
    );
  } catch (error) {
    mensaje(error instanceof Error ? error.message : 'No se ha podido generar el mapa.');
  } finally {
    boton.disabled = false;
    boton.innerHTML = contenidoOriginal;
  }
});

// --- Compartir, guardar y abrir proyecto ---------------------------------------

function actualizarPanelCompartir(): void {
  const enlace = enlaceCompartido(estado, window.location.href);
  $<HTMLInputElement>('compartir-url').value = enlace;
  const texto = `Te comparto mi mapa de ${estado.lugar}, creado con MapAitor: ${enlace}`;
  $<HTMLAnchorElement>('compartir-whatsapp').href =
    `https://wa.me/?text=${encodeURIComponent(texto)}`;
  $<HTMLAnchorElement>('compartir-correo').href =
    `mailto:?subject=${encodeURIComponent(`Mi mapa de ${estado.lugar} — MapAitor`)}` +
    `&body=${encodeURIComponent(texto)}`;
  $<HTMLAnchorElement>('compartir-abrir').href = enlace;
  generarQrSvgDataUrl(enlace)
    .then((url) => { $<HTMLImageElement>('compartir-qr-img').src = url; })
    .catch(() => { /* el enlace sigue disponible sin QR */ });
}

function cerrarPanelCompartir(): void {
  $('panel-compartir').hidden = true;
  $('btn-compartir').setAttribute('aria-expanded', 'false');
}

$('btn-compartir').addEventListener('click', () => {
  const panel = $('panel-compartir');
  if (!panel.hidden) {
    cerrarPanelCompartir();
    return;
  }
  actualizarPanelCompartir();
  panel.hidden = false;
  $('btn-compartir').setAttribute('aria-expanded', 'true');
  $<HTMLInputElement>('compartir-url').select();
});

$('btn-cerrar-compartir').addEventListener('click', cerrarPanelCompartir);

document.addEventListener('click', (evento) => {
  const destino = evento.target as HTMLElement;
  if (!$('panel-compartir').hidden &&
      !destino.closest('#panel-compartir') &&
      !destino.closest('#btn-compartir')) {
    cerrarPanelCompartir();
  }
});

$('btn-copiar-enlace').addEventListener('click', async () => {
  const enlace = $<HTMLInputElement>('compartir-url').value;
  try {
    await navigator.clipboard.writeText(enlace);
  } catch {
    $<HTMLInputElement>('compartir-url').select();
    document.execCommand('copy');
  }
  const texto = $('copiar-texto');
  texto.textContent = '¡Copiado!';
  mensaje('Enlace copiado. Lleva el diseño del mapa, pero no tus capas ni tus fotos.', true);
  window.setTimeout(() => { texto.textContent = 'Copiar'; }, 2200);
});

$('btn-guardar-proyecto').addEventListener('click', () => {
  const blob = new Blob([JSON.stringify(estado, null, 2)], { type: 'application/json' });
  descargarBlob(blob, 'proyecto-mapaitor.json');
  mensaje('Proyecto guardado como archivo, con capas y fotos incluidas.', true);
});

$('btn-abrir-proyecto').addEventListener('click', () => $('archivo-proyecto').click());
$<HTMLInputElement>('archivo-proyecto').addEventListener('change', async (evento) => {
  const archivo = (evento.target as HTMLInputElement).files?.[0];
  (evento.target as HTMLInputElement).value = '';
  if (!archivo) return;
  try {
    estado = sanearEstado(JSON.parse(await archivo.text()));
    aplicarTodoElEstado();
    mensaje('Proyecto abierto.', true);
  } catch {
    mensaje('Ese archivo no es un proyecto de MapAitor válido.');
  }
});

function aplicarTodoElEstado(): void {
  mapa.jumpTo({ center: estado.centro, zoom: estado.zoom, bearing: estado.rotacion });
  entradaAspereza.value = String(estado.aspereza);
  $('aspereza-valor').textContent = estado.aspereza.toFixed(1);
  selectorDensidad.value = estado.densidad;
  for (const [id, clave] of interruptoresOcultar) {
    $<HTMLInputElement>(id).checked = estado.ocultar[clave];
  }
  entradaFotosTamano.value = String(estado.fotosTamano);
  selectorFotosMarco.value = estado.fotosMarco;
  aplicarEstiloActual();
  renderizarListas();
  sincronizarSalida();
  redibujarAdornos();
  cambiado();
  programarMiniaturas();
}

// --- Arranque -------------------------------------------------------------------

if (window.innerWidth < 1024) {
  $('aviso-estrecho').hidden = false;
}
$('aviso-continuar').addEventListener('click', () => {
  $('aviso-estrecho').hidden = true;
  ajustarPoster();
});

enlazarSalida();
sincronizarSalida();
renderizarListas();
aplicarEstiloActual();
actualizarCajetinPrevia();
actualizarEstadoMapa();
sincronizarRotacion();
ajustarPoster();
if (recuperado) {
  mensaje('Hemos recuperado tu último diseño guardado en este navegador.', true);
}

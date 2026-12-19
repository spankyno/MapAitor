// Exportación del mapa: PNG, JPG, WebP y PDF, con cajetín o solo el mapa.
// No se ofrece SVG: sin un render vectorial fiel sería engañoso vender
// como vectorial una imagen incrustada. Queda dicho en el README.

import { Map as MapaLibre } from 'maplibre-gl';
import { dibujarAdornos } from './adornos';
import type { Estado } from './estado';
import { enlaceCompartido, formatearCoordenadas } from './estado';
import { FUENTES_CSS, obtenerEstilo, paletaEfectiva } from './estilos';
import { clasificarErrorFuente, esErrorDeFuente } from './fuente-mapa';
import {
  ID_FUENTE_BASE, construirEstiloMapa, registrarPatrones,
} from './mapa';
import type { ProveedorMapa } from './mapa';
import { generarQrPngDataUrl } from './qr';

export interface TamanoPreset {
  id: string;
  nombre: string;
  anchoPx: number;
  altoPx: number;
}

export const TAMANOS: TamanoPreset[] = [
  { id: 'a4-apaisado', nombre: 'A4 apaisado (300 dpi)', anchoPx: 3508, altoPx: 2480 },
  { id: 'a4-vertical', nombre: 'A4 vertical (300 dpi)', anchoPx: 2480, altoPx: 3508 },
  { id: 'a5-vertical', nombre: 'A5 vertical (300 dpi)', anchoPx: 1748, altoPx: 2480 },
  { id: 'a5-apaisado', nombre: 'A5 apaisado (300 dpi)', anchoPx: 2480, altoPx: 1748 },
  { id: 'a3-vertical', nombre: 'A3 vertical (300 dpi)', anchoPx: 3508, altoPx: 4961 },
  { id: 'a3-horizontal', nombre: 'A3 apaisado (300 dpi)', anchoPx: 4961, altoPx: 3508 },
  { id: 'a2-vertical', nombre: 'A2 vertical (300 dpi)', anchoPx: 4961, altoPx: 7016 },
  { id: 'pantalla-4k', nombre: 'Pantalla 4K', anchoPx: 3840, altoPx: 2160 },
  { id: 'pantalla-fullhd', nombre: 'Pantalla Full HD', anchoPx: 1920, altoPx: 1080 },
  { id: 'movil', nombre: 'Fondo de móvil', anchoPx: 1290, altoPx: 2796 },
  { id: 'instagram', nombre: 'Instagram cuadrado', anchoPx: 2160, altoPx: 2160 },
  { id: 'instagram-vertical', nombre: 'Instagram vertical', anchoPx: 2160, altoPx: 2700 },
  { id: 'personalizado', nombre: 'Personalizado (mm y dpi)', anchoPx: 0, altoPx: 0 },
];

export function pixelesSalida(estado: Estado): { ancho: number; alto: number } {
  const s = estado.salida;
  if (s.tamanoId === 'personalizado') {
    return {
      ancho: Math.round((s.anchoMm / 25.4) * s.dpi),
      alto: Math.round((s.altoMm / 25.4) * s.dpi),
    };
  }
  const preset =
    TAMANOS.find((t) => t.id === s.tamanoId) ??
    TAMANOS.find((t) => t.id === 'a4-apaisado') ??
    TAMANOS[0];
  return { ancho: preset.anchoPx, alto: preset.altoPx };
}

const LADO_MAXIMO = 9000;

export interface ResultadoExportacion {
  blob: Blob;
  ancho: number;
  alto: number;
  reducido: boolean;
}

function esperarMapaListo(
  mapa: MapaLibre,
  proveedor: ProveedorMapa,
): Promise<void> {
  return new Promise((resolver, rechazar) => {
    const limite = setTimeout(
      () => rechazar(new Error('El mapa ha tardado demasiado en cargar las teselas. Comprueba tu conexión y vuelve a intentarlo.')),
      45000,
    );
    // Evidencia positiva de que hay mapa de verdad: al menos una
    // tesela cargada. areTilesLoaded() a secas devuelve true sin
    // teselas (TileJSON caído en frío) y exportaría un póster en
    // blanco sin dar opción al reintento con la fuente alternativa.
    let teselaCargada = false;
    let metadatosRecibidos = false;
    let terminado = false;
    const comprobar = () => {
      if (terminado) return;
      if (teselaCargada && mapa.loaded() && mapa.areTilesLoaded()) {
        terminado = true;
        clearTimeout(limite);
        // Un fotograma más para que el lienzo quede pintado del todo.
        requestAnimationFrame(() => requestAnimationFrame(() => resolver()));
      }
    };
    mapa.on('sourcedata', (evento) => {
      if (evento.sourceId !== ID_FUENTE_BASE) return;
      if (evento.sourceDataType === 'metadata') metadatosRecibidos = true;
      if (evento.tile?.state === 'loaded') {
        teselaCargada = true;
        comprobar();
      }
    });
    mapa.on('error', (evento) => {
      if (terminado || teselaCargada || metadatosRecibidos) return;
      if (!esErrorDeFuente(evento, ID_FUENTE_BASE, proveedor)) return;
      // Sin TileJSON ni teselas no va a llegar nada: se rechaza ya
      // para reintentar con la alternativa.
      if (clasificarErrorFuente(evento, proveedor, ID_FUENTE_BASE) === 'metadatos') {
        terminado = true;
        clearTimeout(limite);
        rechazar(new Error('La fuente de mapas no responde.'));
      }
    });
    mapa.on('idle', comprobar);
    mapa.on('load', comprobar);
    comprobar();
  });
}

function cargarImagen(src: string): Promise<HTMLImageElement> {
  return new Promise((resolver, rechazar) => {
    const img = new Image();
    img.onload = () => resolver(img);
    img.onerror = rechazar;
    img.src = src;
  });
}

export async function exportarMapa(
  estado: Estado,
  proveedor: ProveedorMapa = 'openfreemap',
  alUsarAlternativa?: () => void,
): Promise<ResultadoExportacion> {
  try {
    return await exportarConProveedor(estado, proveedor);
  } catch (error) {
    // La exportación usa la misma fuente que la vista previa; si la
    // principal deja de responder justo al exportar, se reintenta una
    // vez con la alternativa en vez de dejar al usuario sin póster.
    if (proveedor !== 'openfreemap') throw error;
    const resultado = await exportarConProveedor(estado, 'versatiles');
    alUsarAlternativa?.();
    return resultado;
  }
}

async function exportarConProveedor(
  estado: Estado,
  proveedor: ProveedorMapa,
): Promise<ResultadoExportacion> {
  const estilo = obtenerEstilo(estado.estiloId);
  const paleta = paletaEfectiva(estilo, estado.paletaPersonalizada);
  let { ancho, alto } = pixelesSalida(estado);
  let reducido = false;
  const ladoMayor = Math.max(ancho, alto);
  if (ladoMayor > LADO_MAXIMO) {
    const factor = LADO_MAXIMO / ladoMayor;
    ancho = Math.round(ancho * factor);
    alto = Math.round(alto * factor);
    reducido = true;
  }

  const conCajetin = estado.salida.conCajetin;
  const altoCajetin = conCajetin ? Math.round(alto * 0.15) : 0;
  const altoMapa = alto - altoCajetin;
  const yMapa = conCajetin && estado.salida.cajetinPosicion === 'superior' ? altoCajetin : 0;
  const yCajetin = conCajetin && estado.salida.cajetinPosicion === 'superior' ? 0 : altoMapa;

  // Mapa fuera de pantalla a la resolución exacta de salida.
  const contenedor = document.createElement('div');
  contenedor.style.cssText =
    `position:fixed;left:-20000px;top:0;width:${ancho}px;height:${altoMapa}px;`;
  document.body.appendChild(contenedor);
  const mapa = new MapaLibre({
    container: contenedor,
    style: construirEstiloMapa(estilo, paleta, estado.ocultar, estado.densidad, proveedor),
    center: estado.centro,
    zoom: estado.zoom,
    bearing: estado.rotacion,
    interactive: false,
    attributionControl: false,
    preserveDrawingBuffer: true,
    pixelRatio: 1,
    fadeDuration: 0,
  });
  registrarPatrones(mapa);

  try {
    await esperarMapaListo(mapa, proveedor);

    const lienzo = document.createElement('canvas');
    lienzo.width = ancho;
    lienzo.height = alto;
    const ctx = lienzo.getContext('2d')!;
    ctx.fillStyle = paleta.fondo;
    ctx.fillRect(0, 0, ancho, alto);
    ctx.drawImage(mapa.getCanvas(), 0, yMapa, ancho, altoMapa);

    // Capas, fotos y notas con la misma proyección del mapa exportado.
    const escala = ancho / 1100; // referencia: el editor ronda los 1100 px de ancho
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, yMapa, ancho, altoMapa);
    ctx.clip();
    ctx.translate(0, yMapa);
    dibujarAdornos(ctx, estado, (lng, lat) => mapa.project([lng, lat]), {
      escala: Math.max(0.6, escala),
      estilo: { ...estilo, paleta },
      alCargarFoto: () => undefined,
    });
    ctx.restore();

    if (conCajetin) {
      await dibujarCajetin(ctx, estado, {
        x: 0, y: yCajetin, ancho, alto: altoCajetin, mapa,
      });
    }

    // Crédito legal, siempre, también en «solo mapa». Con cajetín
    // inferior va sobre el mapa, justo encima del cajetín: en la
    // esquina del lienzo caía encima del QR y lo deterioraba.
    const limiteCredito = conCajetin && estado.salida.cajetinPosicion !== 'superior'
      ? altoMapa
      : alto;
    dibujarCredito(ctx, ancho, limiteCredito, paleta.etiqueta, paleta.fondo);

    const formato = estado.salida.formato;
    let blob: Blob;
    if (formato === 'pdf') {
      blob = await lienzoAPdf(lienzo, estado);
    } else {
      const tipo = formato === 'jpg' ? 'image/jpeg' : formato === 'webp' ? 'image/webp' : 'image/png';
      blob = await new Promise<Blob>((resolver, rechazar) => {
        lienzo.toBlob(
          (b) => (b ? resolver(b) : rechazar(new Error('No se ha podido generar la imagen.'))),
          tipo,
          0.92,
        );
      });
    }
    return { blob, ancho, alto, reducido };
  } finally {
    mapa.remove();
    contenedor.remove();
  }
}

export interface Rectangulo { x: number; y: number; ancho: number; alto: number }

/**
 * Caja del crédito OSM: alineada a la derecha, con su borde inferior
 * `limiteInferior` (el borde inferior del mapa). Con cajetín inferior
 * ese límite es el inicio del cajetín, así el crédito queda sobre el
 * mapa y nunca encima del QR ni de su zona de silencio.
 */
export function rectanguloCredito(
  ancho: number, limiteInferior: number, anchoTexto: number, tamano: number,
): Rectangulo {
  const margen = tamano * 0.7;
  const cajaAncho = Math.min(ancho, anchoTexto + margen * 1.2);
  const cajaAlto = tamano + margen;
  return {
    x: Math.max(0, ancho - cajaAncho - margen * 0.4),
    y: Math.max(0, limiteInferior - cajaAlto - margen * 0.4),
    ancho: cajaAncho,
    alto: cajaAlto,
  };
}

/** Rectángulo del QR dentro del cajetín (94 % de su alto, a la derecha). */
export function rectanguloQrCajetin(
  ancho: number, yCajetin: number, altoCajetin: number,
): Rectangulo {
  const margen = ancho * 0.035;
  const lado = altoCajetin * 0.94;
  return {
    x: ancho - margen - lado,
    y: yCajetin + (altoCajetin - lado) / 2,
    ancho: lado,
    alto: lado,
  };
}

function dibujarCredito(
  ctx: CanvasRenderingContext2D,
  ancho: number, limiteInferior: number, color: string, fondo: string,
): void {
  const texto = '© OpenStreetMap contributors';
  let tamano = Math.max(13, Math.round(ancho * 0.009));
  ctx.save();
  ctx.font = `${tamano}px system-ui, Arial, sans-serif`;
  // En lienzos muy estrechos el crédito se reduce para caber entero.
  const anchoTextoInicial = ctx.measureText(texto).width;
  if (anchoTextoInicial > ancho * 0.92) {
    tamano = Math.max(8, Math.floor(tamano * ((ancho * 0.92) / anchoTextoInicial)));
    ctx.font = `${tamano}px system-ui, Arial, sans-serif`;
  }
  ctx.textAlign = 'right';
  ctx.textBaseline = 'bottom';
  const margen = tamano * 0.7;
  const anchoTexto = ctx.measureText(texto).width;
  const caja = rectanguloCredito(ancho, limiteInferior, anchoTexto, tamano);
  ctx.globalAlpha = 0.75;
  ctx.fillStyle = fondo;
  ctx.fillRect(caja.x, caja.y, caja.ancho, caja.alto);
  ctx.globalAlpha = 0.95;
  ctx.fillStyle = color;
  ctx.fillText(texto, caja.x + caja.ancho - margen * 0.6, caja.y + caja.alto - margen * 0.3);
  ctx.restore();
}

interface ZonaCajetin {
  x: number; y: number; ancho: number; alto: number; mapa: MapaLibre;
}

async function dibujarCajetin(
  ctx: CanvasRenderingContext2D,
  estado: Estado,
  zona: ZonaCajetin,
): Promise<void> {
  const estilo = obtenerEstilo(estado.estiloId);
  const paleta = paletaEfectiva(estilo, estado.paletaPersonalizada);
  const s = estado.salida;
  const { ancho, alto, y } = zona;
  const margen = ancho * 0.035;

  ctx.save();
  ctx.fillStyle = paleta.fondo;
  ctx.fillRect(0, y, ancho, alto);
  ctx.strokeStyle = paleta.etiqueta;
  ctx.globalAlpha = 0.35;
  ctx.lineWidth = Math.max(1, alto * 0.006);
  ctx.beginPath();
  const yLinea = s.cajetinPosicion === 'superior' ? y + alto : y;
  ctx.moveTo(0, yLinea);
  ctx.lineTo(ancho, yLinea);
  ctx.stroke();
  ctx.globalAlpha = 1;

  // Título y subtítulo a la izquierda.
  const fuente = FUENTES_CSS[estilo.fuente];
  ctx.fillStyle = paleta.etiqueta;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  const tamTitulo = alto * 0.34;
  ctx.font = `700 ${tamTitulo}px ${fuente}`;
  const titulo = s.titulo.trim() || estado.lugar.toUpperCase();
  ctx.fillText(titulo, margen, y + alto * 0.46, ancho * 0.52);

  const lineasBajo: string[] = [];
  if (s.subtitulo.trim()) lineasBajo.push(s.subtitulo.trim());
  if (s.mostrarCoordenadas) {
    lineasBajo.push(formatearCoordenadas(estado.centro[0], estado.centro[1]));
  }
  ctx.font = `${alto * 0.15}px ${fuente}`;
  ctx.globalAlpha = 0.85;
  lineasBajo.forEach((linea, i) => {
    ctx.fillText(linea, margen, y + alto * (0.68 + i * 0.2), ancho * 0.52);
  });
  ctx.globalAlpha = 1;

  // Leyenda automática: capas visibles y fotos.
  let xDerecha = ancho - margen;
  if (s.mostrarQr) {
    try {
      const enlace = enlaceCompartido(estado, window.location.href);
      const qrUrl = await generarQrPngDataUrl(enlace, 960);
      const qr = await cargarImagen(qrUrl);
      // Lo mayor posible en el cajetín, con su margen blanco.
      const rectQr = rectanguloQrCajetin(ancho, y, alto);
      const lado = rectQr.ancho;
      xDerecha = rectQr.x;
      ctx.drawImage(qr, rectQr.x, y + (alto - lado) / 2, lado, lado);
      xDerecha -= margen * 0.6;
    } catch {
      // Si el QR falla, el cajetín sale sin él; no es motivo para abortar.
    }
  }
  if (s.mostrarBrujula) {
    const radio = alto * 0.3;
    const cx = xDerecha - radio;
    const cy = y + alto / 2;
    dibujarBrujula(ctx, cx, cy, radio, estado.rotacion, paleta.etiqueta);
    xDerecha = cx - radio - margen * 0.6;
  }
  if (s.mostrarEscala) {
    const anchoEscala = dibujarEscala(ctx, zona.mapa, xDerecha, y + alto * 0.72, alto, paleta.etiqueta, fuente);
    xDerecha -= anchoEscala + margen * 0.6;
  }
  if (s.mostrarLeyenda) {
    dibujarLeyenda(ctx, estado, xDerecha, y, alto, paleta.etiqueta, fuente);
  }
  ctx.restore();
}

function dibujarBrujula(
  ctx: CanvasRenderingContext2D,
  cx: number, cy: number, radio: number, rotacion: number, color: string,
): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = Math.max(1.2, radio * 0.045);
  ctx.beginPath();
  ctx.arc(0, 0, radio, 0, Math.PI * 2);
  ctx.stroke();
  ctx.rotate((-rotacion * Math.PI) / 180);
  // Flecha al norte.
  ctx.beginPath();
  ctx.moveTo(0, -radio * 0.78);
  ctx.lineTo(radio * 0.2, radio * 0.25);
  ctx.lineTo(0, radio * 0.08);
  ctx.lineTo(-radio * 0.2, radio * 0.25);
  ctx.closePath();
  ctx.fill();
  ctx.font = `700 ${radio * 0.52}px Georgia, serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('N', 0, -radio * 1.02);
  ctx.restore();
}

/** Dibuja la escala gráfica alineada a la derecha; devuelve su ancho. */
function dibujarEscala(
  ctx: CanvasRenderingContext2D,
  mapa: MapaLibre,
  xDerecha: number, yBase: number, altoCajetin: number, color: string, fuente: string,
): number {
  const centro = mapa.getCenter();
  const p1 = mapa.project(centro);
  const p2 = { x: p1.x + 100, y: p1.y };
  const otro = mapa.unproject([p2.x, p2.y]);
  // Metros por cada 100 px del mapa exportado (escala del mapa, no de capas).
  const metros100 = distanciaMetros(centro.lng, centro.lat, otro.lng, otro.lat);
  const candidatos = [10, 20, 50, 100, 200, 500, 1000, 2000, 5000, 10000, 20000, 50000, 100000];
  const objetivo = metros100 * 2.2; // buscamos una barra de unos 220 px
  const distancia = candidatos.reduce((mejor, c) =>
    Math.abs(c - objetivo) < Math.abs(mejor - objetivo) ? c : mejor, candidatos[0]);
  const anchoBarra = (distancia / metros100) * 100;
  const etiqueta = distancia >= 1000 ? `${distancia / 1000} km` : `${distancia} m`;
  const altoBarra = Math.max(4, altoCajetin * 0.05);

  ctx.save();
  ctx.fillStyle = color;
  ctx.strokeStyle = color;
  ctx.lineWidth = Math.max(1, altoCajetin * 0.008);
  const x = xDerecha - anchoBarra;
  ctx.fillRect(x, yBase, anchoBarra / 2, altoBarra);
  ctx.strokeRect(x + anchoBarra / 2, yBase, anchoBarra / 2, altoBarra);
  ctx.font = `${altoCajetin * 0.14}px ${fuente}`;
  ctx.textAlign = 'center';
  ctx.fillText('0', x, yBase - altoCajetin * 0.05);
  ctx.fillText(etiqueta, x + anchoBarra, yBase - altoCajetin * 0.05);
  ctx.restore();
  return anchoBarra;
}

function distanciaMetros(lng1: number, lat1: number, lng2: number, lat2: number): number {
  const R = 6371000;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLng = ((lng2 - lng1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) * Math.cos((lat2 * Math.PI) / 180) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(a));
}

function dibujarLeyenda(
  ctx: CanvasRenderingContext2D,
  estado: Estado,
  xDerecha: number, y: number, alto: number, color: string, fuente: string,
): void {
  const elementos: { color: string; texto: string; esFoto: boolean }[] = [];
  for (const capa of estado.capas) {
    if (capa.visible) elementos.push({ color: capa.color, texto: capa.nombre, esFoto: false });
  }
  const fotosVisibles = estado.fotos.filter((f) => f.visible).length;
  if (fotosVisibles > 0) {
    elementos.push({
      color: '#d43d2a',
      texto: fotosVisibles === 1 ? '1 foto' : `${fotosVisibles} fotos`,
      esFoto: true,
    });
  }
  if (elementos.length === 0) return;

  const maximo = 5;
  const visibles = elementos.slice(0, maximo);
  const tamFuente = alto * 0.145;
  const altoLinea = alto * 0.19;
  ctx.save();
  ctx.font = `${tamFuente}px ${fuente}`;
  const anchoTexto = Math.max(...visibles.map((el) => ctx.measureText(el.texto).width));
  const anchoMuestra = alto * 0.22;
  const x = xDerecha - anchoMuestra - anchoTexto - alto * 0.08;
  let yLinea = y + alto / 2 - ((visibles.length - 1) * altoLinea) / 2;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  for (const el of visibles) {
    if (el.esFoto) {
      ctx.fillStyle = el.color;
      ctx.beginPath();
      ctx.arc(x + anchoMuestra / 2, yLinea, alto * 0.045, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.strokeStyle = el.color;
      ctx.lineWidth = Math.max(2, alto * 0.028);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(x, yLinea);
      ctx.lineTo(x + anchoMuestra, yLinea);
      ctx.stroke();
    }
    ctx.fillStyle = color;
    ctx.fillText(el.texto, x + anchoMuestra + alto * 0.08, yLinea);
    yLinea += altoLinea;
  }
  if (elementos.length > maximo) {
    ctx.globalAlpha = 0.75;
    ctx.fillText(`y ${elementos.length - maximo} más…`, x, yLinea);
    ctx.globalAlpha = 1;
  }
  ctx.restore();
}

async function lienzoAPdf(lienzo: HTMLCanvasElement, estado: Estado): Promise<Blob> {
  const jpeg = await new Promise<Blob>((resolver, rechazar) => {
    lienzo.toBlob(
      (b) => (b ? resolver(b) : rechazar(new Error('No se ha podido generar el PDF.'))),
      'image/jpeg',
      0.94,
    );
  });
  const { PDFDocument } = await import('pdf-lib');
  const pdf = await PDFDocument.create();
  const imagen = await pdf.embedJpg(await jpeg.arrayBuffer());
  const dpi = estado.salida.tamanoId === 'personalizado' ? estado.salida.dpi : 300;
  const anchoPt = (lienzo.width / dpi) * 72;
  const altoPt = (lienzo.height / dpi) * 72;
  const pagina = pdf.addPage([anchoPt, altoPt]);
  pagina.drawImage(imagen, { x: 0, y: 0, width: anchoPt, height: altoPt });
  pdf.setTitle(estado.salida.titulo || 'MapAitor');
  pdf.setCreator('MapAitor');
  const bytes = await pdf.save();
  return new Blob([bytes.buffer as ArrayBuffer], { type: 'application/pdf' });
}

export function descargarBlob(blob: Blob, nombreArchivo: string): void {
  const url = URL.createObjectURL(blob);
  const enlace = document.createElement('a');
  enlace.href = url;
  enlace.download = nombreArchivo;
  enlace.click();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

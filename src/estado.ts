// Estado completo del diseño de MapAitor.
// Un único objeto JSON: es lo que se guarda en archivo, lo que se
// autoguarda en el navegador y (sin archivos del usuario) lo que
// viaja en el enlace compartible.

export type LngLat = [number, number];

export interface CapaUsuario {
  id: string;
  nombre: string;
  visible: boolean;
  color: string;
  grosor: number; // px en pantalla
  opacidad: number; // 0..1
  lineas: LngLat[][];
  puntos: { lng: number; lat: number; nombre: string }[];
}

export interface FotoPin {
  id: string;
  nombre: string;
  lng: number;
  lat: number;
  miniatura: string; // dataURL jpeg generado en local
  visible: boolean;
}

export interface Nota {
  id: string;
  texto: string;
  lng: number;
  lat: number;
  tamano: number; // px en pantalla
  color: string;
}

export interface Paleta {
  fondo: string;
  agua: string;
  parque: string;
  bosque: string;
  edificio: string;
  calle: string;
  callePrincipal: string;
  etiqueta: string;
}

export type DensidadEtiquetas = 'pocas' | 'normal' | 'muchas';

export interface Estado {
  version: 1;
  centro: LngLat;
  zoom: number;
  rotacion: number; // bearing en grados
  lugar: string;
  estiloId: string;
  aspereza: number; // 0..3, trazo de capas/notas/pines
  paletaPersonalizada: Partial<Paleta>;
  densidad: DensidadEtiquetas;
  ocultar: {
    edificios: boolean;
    callesMenores: boolean;
    etiquetas: boolean;
    pois: boolean;
  };
  capas: CapaUsuario[];
  fotos: FotoPin[];
  fotosTamano: number; // px en pantalla
  fotosMarco: 'ninguno' | 'polaroid' | 'circular';
  notas: Nota[];
  salida: {
    conCajetin: boolean;
    cajetinPosicion: 'inferior' | 'superior';
    titulo: string;
    subtitulo: string;
    mostrarCoordenadas: boolean;
    mostrarLeyenda: boolean;
    mostrarBrujula: boolean;
    mostrarEscala: boolean;
    mostrarQr: boolean;
    tamanoId: string;
    /** True solo si el usuario eligió el tamaño en el selector. Sirve para
     *  migrar autoguardados antiguos que nacían en A4 vertical. */
    tamanoConfirmado: boolean;
    anchoMm: number;
    altoMm: number;
    dpi: number;
    formato: 'png' | 'jpg' | 'webp' | 'pdf';
  };
}

export function estadoPorDefecto(): Estado {
  return {
    version: 1,
    centro: [-3.6812, 42.3448], // Burgos
    zoom: 13,
    rotacion: 0,
    lugar: 'Burgos',
    estiloId: 'acuarela',
    aspereza: 1.4,
    paletaPersonalizada: {},
    densidad: 'normal',
    ocultar: { edificios: false, callesMenores: false, etiquetas: false, pois: false },
    capas: [],
    fotos: [],
    fotosTamano: 72,
    fotosMarco: 'polaroid',
    notas: [],
    salida: {
      conCajetin: true,
      cajetinPosicion: 'inferior',
      titulo: 'BURGOS',
      subtitulo: '',
      mostrarCoordenadas: true,
      mostrarLeyenda: true,
      mostrarBrujula: true,
      mostrarEscala: true,
      mostrarQr: false,
      tamanoId: 'a4-apaisado',
      tamanoConfirmado: false,
      anchoMm: 297,
      altoMm: 210,
      dpi: 300,
      formato: 'png',
    },
  };
}

let contadorId = 0;
export function nuevoId(prefijo = 'id'): string {
  contadorId += 1;
  return `${prefijo}-${Date.now().toString(36)}-${contadorId.toString(36)}`;
}

const esNumero = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
const esTexto = (v: unknown): v is string => typeof v === 'string';

/** Fusiona un objeto desconocido con los valores por defecto, sin fiarse de él. */
export function sanearEstado(bruto: unknown): Estado {
  const base = estadoPorDefecto();
  if (!bruto || typeof bruto !== 'object') return base;
  const e = bruto as Record<string, unknown>;

  if (Array.isArray(e.centro) && esNumero(e.centro[0]) && esNumero(e.centro[1])) {
    base.centro = [e.centro[0], e.centro[1]];
  }
  if (esNumero(e.zoom)) base.zoom = Math.min(19, Math.max(2, e.zoom));
  if (esNumero(e.rotacion)) base.rotacion = ((e.rotacion % 360) + 360) % 360;
  if (esTexto(e.lugar)) base.lugar = e.lugar.slice(0, 120);
  if (esTexto(e.estiloId)) base.estiloId = e.estiloId;
  if (esNumero(e.aspereza)) base.aspereza = Math.min(3, Math.max(0, e.aspereza));
  if (e.paletaPersonalizada && typeof e.paletaPersonalizada === 'object') {
    const p = e.paletaPersonalizada as Record<string, unknown>;
    const claves: (keyof Paleta)[] = [
      'fondo', 'agua', 'parque', 'bosque', 'edificio', 'calle', 'callePrincipal', 'etiqueta',
    ];
    for (const c of claves) {
      if (esTexto(p[c]) && /^#[0-9a-fA-F]{6}$/.test(p[c] as string)) {
        base.paletaPersonalizada[c] = p[c] as string;
      }
    }
  }
  if (e.densidad === 'pocas' || e.densidad === 'normal' || e.densidad === 'muchas') {
    base.densidad = e.densidad;
  }
  if (e.ocultar && typeof e.ocultar === 'object') {
    const o = e.ocultar as Record<string, unknown>;
    base.ocultar = {
      edificios: o.edificios === true,
      callesMenores: o.callesMenores === true,
      etiquetas: o.etiquetas === true,
      pois: o.pois === true,
    };
  }
  if (Array.isArray(e.capas)) base.capas = e.capas.filter(esCapaValida).slice(0, 50);
  if (Array.isArray(e.fotos)) base.fotos = e.fotos.filter(esFotoValida).slice(0, 200);
  if (esNumero(e.fotosTamano)) base.fotosTamano = Math.min(220, Math.max(36, e.fotosTamano));
  if (e.fotosMarco === 'ninguno' || e.fotosMarco === 'polaroid' || e.fotosMarco === 'circular') {
    base.fotosMarco = e.fotosMarco;
  }
  if (Array.isArray(e.notas)) {
    base.notas = e.notas.filter(esNotaValida).slice(0, 100)
      .map((n) => ({
        ...n,
        id: esTexto(n.id) && n.id ? n.id : nuevoId('nota'),
        tamano: esNumero(n.tamano) ? Math.min(60, Math.max(10, n.tamano)) : 22,
        color: esTexto(n.color) && /^#[0-9a-fA-F]{6}$/.test(n.color) ? n.color : '#33302a',
      }));
  }
  if (e.salida && typeof e.salida === 'object') {
    const s = e.salida as Record<string, unknown>;
    const salida = { ...base.salida };
    if (typeof s.conCajetin === 'boolean') salida.conCajetin = s.conCajetin;
    if (s.cajetinPosicion === 'inferior' || s.cajetinPosicion === 'superior') {
      salida.cajetinPosicion = s.cajetinPosicion;
    }
    if (esTexto(s.titulo)) salida.titulo = s.titulo.slice(0, 80);
    if (esTexto(s.subtitulo)) salida.subtitulo = s.subtitulo.slice(0, 120);
    for (const c of [
      'mostrarCoordenadas', 'mostrarLeyenda', 'mostrarBrujula', 'mostrarEscala', 'mostrarQr',
    ] as const) {
      if (typeof s[c] === 'boolean') salida[c] = s[c] as boolean;
    }
    if (esTexto(s.tamanoId)) {
      // Migración: el antiguo «a4-horizontal» es hoy «A4 apaisado».
      salida.tamanoId = s.tamanoId === 'a4-horizontal' ? 'a4-apaisado' : s.tamanoId;
    }
    if (typeof s.tamanoConfirmado === 'boolean') {
      salida.tamanoConfirmado = s.tamanoConfirmado;
    }
    if (esNumero(s.anchoMm)) salida.anchoMm = Math.min(2000, Math.max(30, s.anchoMm));
    if (esNumero(s.altoMm)) salida.altoMm = Math.min(2000, Math.max(30, s.altoMm));
    if (esNumero(s.dpi)) salida.dpi = Math.min(600, Math.max(72, s.dpi));
    if (s.formato === 'png' || s.formato === 'jpg' || s.formato === 'webp' || s.formato === 'pdf') {
      salida.formato = s.formato;
    }
    base.salida = salida;
  }
  return base;
}

function esCapaValida(v: unknown): v is CapaUsuario {
  if (!v || typeof v !== 'object') return false;
  const c = v as Record<string, unknown>;
  return (
    esTexto(c.id) && esTexto(c.nombre) && Array.isArray(c.lineas) && Array.isArray(c.puntos)
  );
}

function esFotoValida(v: unknown): v is FotoPin {
  if (!v || typeof v !== 'object') return false;
  const f = v as Record<string, unknown>;
  return (
    esTexto(f.id) && esNumero(f.lng) && esNumero(f.lat) &&
    esTexto(f.miniatura) && (f.miniatura as string).startsWith('data:image/')
  );
}

function esNotaValida(v: unknown): v is Nota {
  if (!v || typeof v !== 'object') return false;
  const n = v as Record<string, unknown>;
  return esTexto(n.texto) && esNumero(n.lng) && esNumero(n.lat) &&
    (n.id === undefined || esTexto(n.id));
}

// --- Enlace compartible -----------------------------------------------------
// El enlace lleva el diseño del mapa, pero NO los archivos del usuario
// (capas importadas ni fotos): serían demasiado grandes y son suyos.
//
// Formato v2 (prefijo «2» + base64url binario): solo viajan las
// diferencias frente al diseño por defecto, con índices en vez de
// nombres (estilo, tamaño), coordenadas como enteros delta y textos
// UTF-8 con longitud. Un diseño típico pasa de ~265 a ~90 caracteres,
// así el QR baja de la versión 12 (65 módulos) a la 6 (41 módulos) y
// cada módulo se ve mucho más grande en pantalla: eso es lo que hace
// que la cámara del móvil lo lea. Los enlaces antiguos (JSON en
// base64url, sin prefijo) se siguen abriendo igual.

/** Orden fijo de estilos en el enlace v2: debe coincidir con ESTILOS. */
export const IDS_ESTILO_ENLACE = [
  'lapiz', 'tinta-china', 'boligrafo-azul', 'acuarela', 'blueprint',
  'papel-vintage', 'mapa-tesoro', 'grabado', 'linograbado', 'risografia',
  'pop', 'bauhaus', 'art-deco', 'mediterraneo', 'alpino', 'carta-nautica',
  'pizarra', 'oscuro-nocturno', 'papel-kraft', 'atlas-escolar', 'azulejo',
  'camino', 'plano-metro', 'topografico', 'vidriera', 'bordado', 'manga',
  'neon',
] as const;

/** Orden fijo de tamaños en el enlace v2: debe coincidir con TAMANOS. */
export const IDS_TAMANO_ENLACE = [
  'a4-apaisado', 'a4-vertical', 'a5-vertical', 'a5-apaisado', 'a3-vertical',
  'a3-horizontal', 'a2-vertical', 'pantalla-4k', 'pantalla-fullhd', 'movil',
  'instagram', 'instagram-vertical', 'personalizado',
] as const;

const CLAVES_PALETA: (keyof Paleta)[] = [
  'fondo', 'agua', 'parque', 'bosque', 'edificio', 'calle', 'callePrincipal', 'etiqueta',
];
const DENSIDADES: DensidadEtiquetas[] = ['pocas', 'normal', 'muchas'];
const MARCOS = ['ninguno', 'polaroid', 'circular'] as const;
const FORMATOS = ['png', 'jpg', 'webp', 'pdf'] as const;
const ESCALA_COORD = 100000; // 1e-5 grados ≈ 1 m: de sobra para un póster

class Escritor {
  bytes: number[] = [];
  u8(v: number): void { this.bytes.push(v & 0xff); }
  varint(v: number): void {
    let n = v >>> 0;
    while (n >= 0x80) { this.bytes.push((n & 0x7f) | 0x80); n >>>= 7; }
    this.bytes.push(n);
  }
  zigzag(v: number): void { this.varint(((v << 1) ^ (v >> 31)) >>> 0); }
  texto(t: string): void {
    const b = new TextEncoder().encode(t);
    this.varint(b.length);
    b.forEach((x) => this.bytes.push(x));
  }
  color(hex: string): void {
    const n = parseInt(hex.slice(1), 16);
    this.u8(n >> 16); this.u8(n >> 8); this.u8(n);
  }
}

class Lector {
  private pos = 0;
  constructor(private bytes: Uint8Array) {}
  u8(): number {
    if (this.pos >= this.bytes.length) throw new Error('fin');
    return this.bytes[this.pos++];
  }
  varint(): number {
    let n = 0; let desplazamiento = 0;
    for (;;) {
      const b = this.u8();
      n |= (b & 0x7f) << desplazamiento;
      if (!(b & 0x80)) return n >>> 0;
      desplazamiento += 7;
      if (desplazamiento > 28) throw new Error('varint');
    }
  }
  zigzag(): number { const n = this.varint(); return (n >>> 1) ^ -(n & 1); }
  texto(): string {
    const largo = this.varint();
    if (this.pos + largo > this.bytes.length) throw new Error('fin');
    const t = new TextDecoder().decode(this.bytes.subarray(this.pos, this.pos + largo));
    this.pos += largo;
    return t;
  }
  color(): string {
    const n = (this.u8() << 16) | (this.u8() << 8) | this.u8();
    return `#${n.toString(16).padStart(6, '0')}`;
  }
}

function aBase64Url(bytes: Uint8Array): string {
  let binario = '';
  bytes.forEach((b) => { binario += String.fromCharCode(b); });
  return btoa(binario).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function deBase64Url(codigo: string): Uint8Array {
  const base64 = codigo.replace(/-/g, '+').replace(/_/g, '/');
  const binario = atob(base64);
  return Uint8Array.from(binario, (c) => c.charCodeAt(0));
}

export function codificarParaUrl(estado: Estado): string {
  const d = estadoPorDefecto();
  const w = new Escritor();
  const centroLng = Math.round(estado.centro[0] * ESCALA_COORD);
  const centroLat = Math.round(estado.centro[1] * ESCALA_COORD);
  const hayCentro = centroLng !== Math.round(d.centro[0] * ESCALA_COORD)
    || centroLat !== Math.round(d.centro[1] * ESCALA_COORD);
  const hayZoom = Math.round(estado.zoom * 10) !== Math.round(d.zoom * 10);
  const hayRotacion = Math.round(estado.rotacion * 2) % 720 !== 0;
  const hayLugar = estado.lugar !== d.lugar;
  const hayEstilo = estado.estiloId !== d.estiloId;
  const hayAspereza = Math.round(estado.aspereza * 10) !== Math.round(d.aspereza * 10);
  const mascaraPaleta = CLAVES_PALETA.reduce(
    (m, c, i) => (estado.paletaPersonalizada[c] ? m | (1 << i) : m), 0,
  );
  const hayExtras = estado.densidad !== d.densidad
    || JSON.stringify(estado.ocultar) !== JSON.stringify(d.ocultar)
    || estado.fotosTamano !== d.fotosTamano || estado.fotosMarco !== d.fotosMarco;
  const hayNotas = estado.notas.length > 0;
  const s = estado.salida; const sd = d.salida;
  const tituloDerivado = estado.lugar.toUpperCase();
  const hayTitulo = s.titulo !== tituloDerivado;
  const boolsSalida = (s.conCajetin ? 1 : 0) | (s.mostrarCoordenadas ? 2 : 0)
    | (s.mostrarLeyenda ? 4 : 0) | (s.mostrarBrujula ? 8 : 0)
    | (s.mostrarEscala ? 16 : 0) | (s.mostrarQr ? 32 : 0)
    | (s.tamanoConfirmado ? 64 : 0) | (s.cajetinPosicion === 'superior' ? 128 : 0);
  const boolsDefecto = 1 | 2 | 4 | 8 | 16;
  const hayDimensiones = s.anchoMm !== sd.anchoMm || s.altoMm !== sd.altoMm || s.dpi !== sd.dpi;
  const banderasSalida = (boolsSalida !== boolsDefecto ? 1 : 0)
    | (hayTitulo ? 2 : 0) | (s.subtitulo !== sd.subtitulo ? 4 : 0)
    | (s.tamanoId !== sd.tamanoId ? 8 : 0) | (hayDimensiones ? 16 : 0)
    | (s.formato !== sd.formato ? 32 : 0);
  const haySalida = banderasSalida !== 0;

  const banderas = (hayCentro ? 1 : 0) | (hayZoom ? 2 : 0) | (hayRotacion ? 4 : 0)
    | (hayLugar ? 8 : 0) | (hayEstilo ? 16 : 0) | (hayAspereza ? 32 : 0)
    | (mascaraPaleta ? 64 : 0) | (hayExtras ? 128 : 0) | (hayNotas ? 256 : 0)
    | (haySalida ? 512 : 0);
  w.varint(banderas);
  if (hayCentro) {
    w.zigzag(centroLng - Math.round(d.centro[0] * ESCALA_COORD));
    w.zigzag(centroLat - Math.round(d.centro[1] * ESCALA_COORD));
  }
  if (hayZoom) w.u8(Math.round(estado.zoom * 10));
  if (hayRotacion) {
    const r = Math.round(estado.rotacion * 2) % 720;
    w.u8(r & 0xff); w.u8(r >> 8);
  }
  if (hayLugar) w.texto(estado.lugar);
  if (hayEstilo) {
    const i = IDS_ESTILO_ENLACE.indexOf(estado.estiloId as typeof IDS_ESTILO_ENLACE[number]);
    w.u8(i + 1); // 0 = id desconocido, viaja como texto
    if (i < 0) w.texto(estado.estiloId);
  }
  if (hayAspereza) w.u8(Math.round(estado.aspereza * 10));
  if (mascaraPaleta) {
    w.u8(mascaraPaleta);
    CLAVES_PALETA.forEach((c, i) => {
      if (mascaraPaleta & (1 << i)) w.color(estado.paletaPersonalizada[c]!);
    });
  }
  if (hayExtras) {
    const o = estado.ocultar;
    w.u8(DENSIDADES.indexOf(estado.densidad)
      | ((o.edificios ? 1 : 0) | (o.callesMenores ? 2 : 0)
        | (o.etiquetas ? 4 : 0) | (o.pois ? 8 : 0)) << 2);
    const hayFotosTamano = estado.fotosTamano !== d.fotosTamano;
    w.u8(MARCOS.indexOf(estado.fotosMarco) | (hayFotosTamano ? 4 : 0));
    if (hayFotosTamano) w.varint(Math.round(estado.fotosTamano));
  }
  if (hayNotas) {
    w.varint(estado.notas.length);
    for (const nota of estado.notas) {
      const hayTamano = nota.tamano !== 22;
      const hayColor = nota.color.toLowerCase() !== '#33302a';
      w.u8((hayTamano ? 1 : 0) | (hayColor ? 2 : 0));
      w.texto(nota.texto);
      w.zigzag(Math.round(nota.lng * ESCALA_COORD) - centroLng);
      w.zigzag(Math.round(nota.lat * ESCALA_COORD) - centroLat);
      if (hayTamano) w.u8(Math.round(nota.tamano));
      if (hayColor) w.color(nota.color);
    }
  }
  if (haySalida) {
    w.varint(banderasSalida);
    if (banderasSalida & 1) w.u8(boolsSalida);
    if (hayTitulo) w.texto(s.titulo);
    if (banderasSalida & 4) w.texto(s.subtitulo);
    if (banderasSalida & 8) {
      const i = IDS_TAMANO_ENLACE.indexOf(s.tamanoId as typeof IDS_TAMANO_ENLACE[number]);
      w.u8(i + 1);
      if (i < 0) w.texto(s.tamanoId);
    }
    if (hayDimensiones) {
      w.varint(Math.round(s.anchoMm)); w.varint(Math.round(s.altoMm)); w.varint(Math.round(s.dpi));
    }
    if (banderasSalida & 32) w.u8(FORMATOS.indexOf(s.formato));
  }
  return `2${aBase64Url(Uint8Array.from(w.bytes))}`;
}

function decodificarV2(codigo: string): Estado {
  const d = estadoPorDefecto();
  const r = new Lector(deBase64Url(codigo.slice(1)));
  const banderas = r.varint();
  const bruto: Record<string, unknown> = {};
  let centroLng = Math.round(d.centro[0] * ESCALA_COORD);
  let centroLat = Math.round(d.centro[1] * ESCALA_COORD);
  if (banderas & 1) {
    centroLng += r.zigzag(); centroLat += r.zigzag();
    bruto.centro = [centroLng / ESCALA_COORD, centroLat / ESCALA_COORD];
  }
  if (banderas & 2) bruto.zoom = r.u8() / 10;
  if (banderas & 4) bruto.rotacion = (r.u8() | (r.u8() << 8)) / 2;
  if (banderas & 8) bruto.lugar = r.texto();
  if (banderas & 16) {
    const i = r.u8();
    bruto.estiloId = i === 0 ? r.texto() : IDS_ESTILO_ENLACE[i - 1];
  }
  if (banderas & 32) bruto.aspereza = r.u8() / 10;
  if (banderas & 64) {
    const mascara = r.u8();
    const paleta: Record<string, string> = {};
    CLAVES_PALETA.forEach((c, i) => { if (mascara & (1 << i)) paleta[c] = r.color(); });
    bruto.paletaPersonalizada = paleta;
  }
  if (banderas & 128) {
    const b1 = r.u8();
    bruto.densidad = DENSIDADES[b1 & 3] ?? 'normal';
    const o = (b1 >> 2) & 15;
    bruto.ocultar = {
      edificios: !!(o & 1), callesMenores: !!(o & 2),
      etiquetas: !!(o & 4), pois: !!(o & 8),
    };
    const b2 = r.u8();
    bruto.fotosMarco = MARCOS[b2 & 3] ?? 'polaroid';
    if (b2 & 4) bruto.fotosTamano = r.varint();
  }
  if (banderas & 256) {
    const total = r.varint();
    const notas = [];
    for (let i = 0; i < total; i += 1) {
      const f = r.u8();
      const texto = r.texto();
      const lng = (centroLng + r.zigzag()) / ESCALA_COORD;
      const lat = (centroLat + r.zigzag()) / ESCALA_COORD;
      notas.push({
        texto, lng, lat,
        tamano: f & 1 ? r.u8() : 22,
        color: f & 2 ? r.color() : '#33302a',
      });
    }
    bruto.notas = notas;
  }
  const salida: Record<string, unknown> = {};
  if (banderas & 512) {
    const bs = r.varint();
    if (bs & 1) {
      const b = r.u8();
      salida.conCajetin = !!(b & 1);
      salida.mostrarCoordenadas = !!(b & 2);
      salida.mostrarLeyenda = !!(b & 4);
      salida.mostrarBrujula = !!(b & 8);
      salida.mostrarEscala = !!(b & 16);
      salida.mostrarQr = !!(b & 32);
      salida.tamanoConfirmado = !!(b & 64);
      salida.cajetinPosicion = b & 128 ? 'superior' : 'inferior';
    }
    if (bs & 2) salida.titulo = r.texto();
    if (bs & 4) salida.subtitulo = r.texto();
    if (bs & 8) {
      const i = r.u8();
      salida.tamanoId = i === 0 ? r.texto() : IDS_TAMANO_ENLACE[i - 1];
    }
    if (bs & 16) {
      salida.anchoMm = r.varint(); salida.altoMm = r.varint(); salida.dpi = r.varint();
    }
    if (bs & 32) salida.formato = FORMATOS[r.u8()] ?? 'png';
  }
  // Título omitido = nombre del lugar en mayúsculas (el caso habitual).
  if (salida.titulo === undefined) {
    salida.titulo = ((bruto.lugar as string | undefined) ?? d.lugar).toUpperCase();
  }
  bruto.salida = salida;
  const estado = sanearEstado(bruto);
  estado.capas = [];
  estado.fotos = [];
  return estado;
}

export function decodificarDeUrl(codigo: string): Estado | null {
  try {
    if (!codigo) return null;
    if (codigo.startsWith('2')) return decodificarV2(codigo);
    // Enlaces antiguos: JSON (completo o solo diferencias) en base64url.
    const json = new TextDecoder().decode(deBase64Url(codigo));
    const estado = sanearEstado(JSON.parse(json));
    estado.capas = [];
    estado.fotos = [];
    return estado;
  } catch {
    return null;
  }
}

export function enlaceCompartido(estado: Estado, base: string): string {
  return `${base.split('#')[0]}#d=${codificarParaUrl(estado)}`;
}

// --- Guardado automático ----------------------------------------------------

export const CLAVE_AUTOGUARDADO = 'mapaitor-diseno-v1';

export interface ResultadoAutoguardado {
  ok: boolean;
  sinFotos: boolean;
}

export function autoguardar(estado: Estado, storage: Storage): ResultadoAutoguardado {
  try {
    storage.setItem(CLAVE_AUTOGUARDADO, JSON.stringify(estado));
    return { ok: true, sinFotos: false };
  } catch {
    // Probablemente cuota llena por las miniaturas: guardar sin fotos.
    try {
      storage.setItem(CLAVE_AUTOGUARDADO, JSON.stringify({ ...estado, fotos: [] }));
      return { ok: true, sinFotos: true };
    } catch {
      return { ok: false, sinFotos: true };
    }
  }
}

export function recuperarAutoguardado(storage: Storage): Estado | null {
  try {
    const texto = storage.getItem(CLAVE_AUTOGUARDADO);
    if (!texto) return null;
    const bruto = JSON.parse(texto) as { salida?: Record<string, unknown> };
    // La primera versión nacía en A4 vertical y lo autoguardaba sin que
    // el usuario lo eligiera. Si no consta elección expresa en el
    // selector, ese vertical antiguo se migra a A4 apaisado.
    if (bruto?.salida?.tamanoId === 'a4-vertical' && bruto.salida.tamanoConfirmado !== true) {
      bruto.salida.tamanoId = 'a4-apaisado';
    }
    return sanearEstado(bruto);
  } catch {
    return null;
  }
}

export function formatearCoordenadas(lng: number, lat: number): string {
  const latTxt = `${Math.abs(lat).toFixed(4)}° ${lat >= 0 ? 'N' : 'S'}`;
  const lngTxt = `${Math.abs(lng).toFixed(4)}° ${lng >= 0 ? 'E' : 'O'}`;
  return `${latTxt}, ${lngTxt}`;
}

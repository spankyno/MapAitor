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

function redondear(valor: unknown, decimales: number): unknown {
  return typeof valor === 'number'
    ? Math.round(valor * 10 ** decimales) / 10 ** decimales
    : valor;
}

/** Quita del objeto todo lo que coincide con el valor por defecto. */
function soloDiferencias(valor: unknown, defecto: unknown): unknown {
  if (Array.isArray(valor)) {
    return JSON.stringify(valor) === JSON.stringify(defecto) ? undefined : valor;
  }
  if (valor && typeof valor === 'object') {
    const salida: Record<string, unknown> = {};
    const base = (defecto ?? {}) as Record<string, unknown>;
    for (const [clave, v] of Object.entries(valor as Record<string, unknown>)) {
      const diferencia = soloDiferencias(v, base[clave]);
      if (diferencia !== undefined) salida[clave] = diferencia;
    }
    return Object.keys(salida).length > 0 ? salida : undefined;
  }
  return valor === defecto ? undefined : valor;
}

export function codificarParaUrl(estado: Estado): string {
  const { capas: _capas, fotos: _fotos, ...resto } = estado;
  // Enlace corto = QR menos denso y más fácil de escanear: solo viajan
  // las diferencias frente al diseño por defecto, con coordenadas
  // redondeadas y notas sin id (se regenera al abrir). Los enlaces
  // antiguos, con el estado completo, siguen abriéndose igual porque
  // decodificarDeUrl sanea y fusiona con los valores por defecto.
  const compacto = {
    ...resto,
    centro: [redondear(resto.centro[0], 5), redondear(resto.centro[1], 5)],
    zoom: redondear(resto.zoom, 2),
    rotacion: redondear(resto.rotacion, 1),
    aspereza: redondear(resto.aspereza, 2),
    notas: resto.notas.map((n) => ({
      texto: n.texto,
      lng: redondear(n.lng, 5),
      lat: redondear(n.lat, 5),
      ...(n.tamano !== 22 ? { tamano: n.tamano } : {}),
      ...(n.color !== '#33302a' ? { color: n.color } : {}),
    })),
  };
  const { capas: _c, fotos: _f, ...defecto } = estadoPorDefecto();
  const json = JSON.stringify(soloDiferencias(compacto, defecto) ?? {});
  const bytes = new TextEncoder().encode(json);
  let binario = '';
  bytes.forEach((b) => { binario += String.fromCharCode(b); });
  return btoa(binario).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export function decodificarDeUrl(codigo: string): Estado | null {
  try {
    const base64 = codigo.replace(/-/g, '+').replace(/_/g, '/');
    const binario = atob(base64);
    const bytes = Uint8Array.from(binario, (c) => c.charCodeAt(0));
    const json = new TextDecoder().decode(bytes);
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

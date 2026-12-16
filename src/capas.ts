// Lectura de capas del usuario (GPX, KML, KMZ, GeoJSON, TCX, FIT).
// SOLO se extrae la geometría para dibujarla: no se calcula distancia,
// desnivel, tiempos ni ninguna estadística.

import { XMLParser } from 'fast-xml-parser';
import type { CapaUsuario, LngLat } from './estado';
import { nuevoId } from './estado';

export const COLORES_CAPA = [
  '#d43d2a', '#1d6fb8', '#2e8b57', '#e08a00', '#7b3fa0', '#c2187a', '#00838f', '#5d4037',
];

const MAX_PUNTOS_POR_LINEA = 20000;

function coordenadaValida(lng: number, lat: number): boolean {
  return (
    Number.isFinite(lng) && Number.isFinite(lat) &&
    lng >= -180 && lng <= 180 && lat >= -90 && lat <= 90 &&
    !(lng === 0 && lat === 0)
  );
}

function limpiarLinea(puntos: LngLat[]): LngLat[] {
  const validos = puntos.filter(([lng, lat]) => coordenadaValida(lng, lat));
  if (validos.length <= MAX_PUNTOS_POR_LINEA) return validos;
  // Muestreo uniforme para no congelar el navegador con archivos enormes.
  const paso = validos.length / MAX_PUNTOS_POR_LINEA;
  const salida: LngLat[] = [];
  for (let i = 0; i < MAX_PUNTOS_POR_LINEA; i++) salida.push(validos[Math.floor(i * paso)]);
  salida.push(validos[validos.length - 1]);
  return salida;
}

const comoArray = <T,>(v: T | T[] | undefined | null): T[] =>
  v === undefined || v === null ? [] : Array.isArray(v) ? v : [v];

type Nodo = Record<string, unknown>;

/** Busca todos los nodos con una clave (sin importar el prefijo de namespace). */
function buscarTodos(nodo: unknown, clave: string, salida: Nodo[] = []): Nodo[] {
  if (!nodo || typeof nodo !== 'object') return salida;
  if (Array.isArray(nodo)) {
    for (const item of nodo) buscarTodos(item, clave, salida);
    return salida;
  }
  for (const [k, v] of Object.entries(nodo as Nodo)) {
    const sinPrefijo = k.includes(':') ? k.split(':').pop()! : k;
    if (sinPrefijo === clave) {
      for (const item of comoArray(v)) {
        if (item && typeof item === 'object') salida.push(item as Nodo);
      }
    } else {
      buscarTodos(v, clave, salida);
    }
  }
  return salida;
}

function textoDe(nodo: Nodo, clave: string): string {
  for (const [k, v] of Object.entries(nodo)) {
    const sinPrefijo = k.includes(':') ? k.split(':').pop()! : k;
    if (sinPrefijo === clave) {
      if (typeof v === 'string' || typeof v === 'number') return String(v).trim();
      if (v && typeof v === 'object' && '#text' in (v as Nodo)) {
        return String((v as Nodo)['#text']).trim();
      }
    }
  }
  return '';
}

const parserXml = new XMLParser({
  ignoreAttributes: false,
  attributeNamePrefix: '@_',
  removeNSPrefix: false,
  parseTagValue: false,
});

function parsearXml(texto: string): Nodo {
  const limpio = texto.replace(/^\uFEFF/, '');
  return parserXml.parse(limpio) as Nodo;
}

// --- GPX --------------------------------------------------------------------

export function parsearGpx(texto: string): { lineas: LngLat[][]; puntos: CapaUsuario['puntos'] } {
  const raiz = parsearXml(texto);
  const lineas: LngLat[][] = [];
  const puntos: CapaUsuario['puntos'] = [];

  for (const seg of buscarTodos(raiz, 'trkseg')) {
    const linea = comoArray(seg.trkpt as Nodo | Nodo[]).map(puntoGpx).filter(Boolean) as LngLat[];
    if (linea.length > 1) lineas.push(limpiarLinea(linea));
  }
  for (const rte of buscarTodos(raiz, 'rte')) {
    const linea = comoArray(rte.rtept as Nodo | Nodo[]).map(puntoGpx).filter(Boolean) as LngLat[];
    if (linea.length > 1) lineas.push(limpiarLinea(linea));
  }
  for (const wpt of buscarTodos(raiz, 'wpt')) {
    const p = puntoGpx(wpt);
    if (p) puntos.push({ lng: p[0], lat: p[1], nombre: textoDe(wpt, 'name') });
  }
  return { lineas, puntos };
}

function puntoGpx(nodo: Nodo): LngLat | null {
  const lat = parseFloat(String(nodo['@_lat'] ?? ''));
  const lng = parseFloat(String(nodo['@_lon'] ?? ''));
  return coordenadaValida(lng, lat) ? [lng, lat] : null;
}

// --- KML --------------------------------------------------------------------

function parsearCoordenadasKml(texto: string): LngLat[] {
  return texto
    .trim()
    .split(/\s+/)
    .map((par) => {
      const [lng, lat] = par.split(',').map((n) => parseFloat(n));
      return [lng, lat] as LngLat;
    })
    .filter(([lng, lat]) => coordenadaValida(lng, lat));
}

export function parsearKml(texto: string): { lineas: LngLat[][]; puntos: CapaUsuario['puntos'] } {
  const raiz = parsearXml(texto);
  const lineas: LngLat[][] = [];
  const puntos: CapaUsuario['puntos'] = [];

  for (const marca of buscarTodos(raiz, 'Placemark')) {
    const nombre = textoDe(marca, 'name');
    for (const ls of buscarTodos(marca, 'LineString')) {
      const linea = parsearCoordenadasKml(textoDe(ls, 'coordinates'));
      if (linea.length > 1) lineas.push(limpiarLinea(linea));
    }
    for (const anillo of buscarTodos(marca, 'LinearRing')) {
      const linea = parsearCoordenadasKml(textoDe(anillo, 'coordinates'));
      if (linea.length > 1) lineas.push(limpiarLinea(linea));
    }
    for (const pista of buscarTodos(marca, 'Track')) {
      // gx:Track guarda cada punto en <gx:coord>lng lat alt</gx:coord>
      const linea: LngLat[] = [];
      const coordsCrudas: unknown[] = [];
      for (const [clave, valor] of Object.entries(pista)) {
        const sinPrefijo = clave.includes(':') ? clave.split(':').pop()! : clave;
        if (sinPrefijo === 'coord') coordsCrudas.push(...comoArray(valor));
      }
      for (const coord of coordsCrudas) {
        const textoCoord =
          typeof coord === 'string' || typeof coord === 'number'
            ? String(coord)
            : String((coord as Nodo)['#text'] ?? '');
        const partes = textoCoord.trim().split(/\s+/);
        const lng = parseFloat(partes[0]);
        const lat = parseFloat(partes[1]);
        if (coordenadaValida(lng, lat)) linea.push([lng, lat]);
      }
      if (linea.length > 1) lineas.push(limpiarLinea(linea));
    }
    for (const punto of buscarTodos(marca, 'Point')) {
      const coords = parsearCoordenadasKml(textoDe(punto, 'coordinates'));
      if (coords.length > 0) {
        puntos.push({ lng: coords[0][0], lat: coords[0][1], nombre });
      }
    }
  }
  return { lineas, puntos };
}

// --- TCX --------------------------------------------------------------------

export function parsearTcx(texto: string): { lineas: LngLat[][]; puntos: CapaUsuario['puntos'] } {
  const raiz = parsearXml(texto);
  const lineas: LngLat[][] = [];
  for (const pista of buscarTodos(raiz, 'Track')) {
    const linea: LngLat[] = [];
    for (const tp of comoArray(pista.Trackpoint as Nodo | Nodo[])) {
      const posicion = (tp.Position ?? {}) as Nodo;
      const lat = parseFloat(textoDe(posicion, 'LatitudeDegrees'));
      const lng = parseFloat(textoDe(posicion, 'LongitudeDegrees'));
      if (coordenadaValida(lng, lat)) linea.push([lng, lat]);
    }
    if (linea.length > 1) lineas.push(limpiarLinea(linea));
  }
  return { lineas, puntos: [] };
}

// --- GeoJSON ----------------------------------------------------------------

export function parsearGeoJson(texto: string): { lineas: LngLat[][]; puntos: CapaUsuario['puntos'] } {
  const datos = JSON.parse(texto) as Nodo;
  const lineas: LngLat[][] = [];
  const puntos: CapaUsuario['puntos'] = [];

  const procesarGeometria = (geo: Nodo | null, nombre: string) => {
    if (!geo) return;
    const tipo = geo.type as string;
    const coords = geo.coordinates as unknown;
    const aLinea = (arr: unknown): LngLat[] =>
      (Array.isArray(arr) ? arr : [])
        .map((c) => (Array.isArray(c) ? [Number(c[0]), Number(c[1])] as LngLat : null))
        .filter((c): c is LngLat => c !== null && coordenadaValida(c[0], c[1]));

    switch (tipo) {
      case 'LineString': {
        const linea = aLinea(coords);
        if (linea.length > 1) lineas.push(limpiarLinea(linea));
        break;
      }
      case 'MultiLineString':
      case 'Polygon':
        for (const parte of Array.isArray(coords) ? coords : []) {
          const linea = aLinea(parte);
          if (linea.length > 1) lineas.push(limpiarLinea(linea));
        }
        break;
      case 'MultiPolygon':
        for (const poligono of Array.isArray(coords) ? coords : []) {
          for (const anillo of Array.isArray(poligono) ? poligono : []) {
            const linea = aLinea(anillo);
            if (linea.length > 1) lineas.push(limpiarLinea(linea));
          }
        }
        break;
      case 'Point': {
        const c = Array.isArray(coords) ? coords : [];
        const lng = Number(c[0]); const lat = Number(c[1]);
        if (coordenadaValida(lng, lat)) puntos.push({ lng, lat, nombre });
        break;
      }
      case 'MultiPoint':
        for (const c of Array.isArray(coords) ? coords : []) {
          const lng = Number((c as unknown[])[0]); const lat = Number((c as unknown[])[1]);
          if (coordenadaValida(lng, lat)) puntos.push({ lng, lat, nombre });
        }
        break;
      case 'GeometryCollection':
        for (const g of comoArray(geo.geometries as Nodo | Nodo[])) procesarGeometria(g, nombre);
        break;
      default:
        break;
    }
  };

  const procesar = (nodo: Nodo) => {
    if (nodo.type === 'FeatureCollection') {
      for (const f of comoArray(nodo.features as Nodo | Nodo[])) procesar(f);
    } else if (nodo.type === 'Feature') {
      const props = (nodo.properties ?? {}) as Nodo;
      const nombre = typeof props.name === 'string' ? props.name : '';
      procesarGeometria((nodo.geometry ?? null) as Nodo | null, nombre);
    } else {
      procesarGeometria(nodo, '');
    }
  };
  procesar(datos);
  return { lineas, puntos };
}

// --- FIT --------------------------------------------------------------------
// Se intenta con fit-file-parser (carga diferida). Si el archivo no se
// puede leer con fiabilidad, se avisa con claridad y no se inventa nada.

async function parsearFit(datos: ArrayBuffer): Promise<{ lineas: LngLat[][]; puntos: CapaUsuario['puntos'] }> {
  const modulo = await import('fit-file-parser');
  const FitParser = (modulo as { default: new (opciones: object) => {
    parse: (buf: ArrayBuffer, cb: (error: Error | null, datos: unknown) => void) => void;
  } }).default;
  const parser = new FitParser({ force: true, speedUnit: 'km/h', lengthUnit: 'km' });
  const resultado = await new Promise<unknown>((resolver, rechazar) => {
    parser.parse(datos, (error, datosParseados) => {
      if (error) rechazar(error);
      else resolver(datosParseados);
    });
  });
  const registros = ((resultado as Nodo)?.records ?? []) as Nodo[];
  const linea: LngLat[] = [];
  for (const r of registros) {
    const lat = Number(r.position_lat);
    const lng = Number(r.position_long);
    if (coordenadaValida(lng, lat)) linea.push([lng, lat]);
  }
  if (linea.length < 2) {
    throw new Error('El archivo FIT no contiene una ruta con posiciones GPS legibles.');
  }
  return { lineas: [limpiarLinea(linea)], puntos: [] };
}

// --- Entrada principal --------------------------------------------------------

export async function leerArchivoCapa(
  archivo: File,
  indiceColor: number,
): Promise<CapaUsuario> {
  const nombreBase = archivo.name.replace(/\.[^.]+$/, '');
  const extension = archivo.name.split('.').pop()?.toLowerCase() ?? '';
  let geometria: { lineas: LngLat[][]; puntos: CapaUsuario['puntos'] };

  if (extension === 'kmz') {
    const { default: JSZip } = await import('jszip');
    const zip = await JSZip.loadAsync(await archivo.arrayBuffer());
    const entradaKml = Object.values(zip.files).find((f) => f.name.toLowerCase().endsWith('.kml'));
    if (!entradaKml) throw new Error(`«${archivo.name}» no contiene ningún archivo KML dentro.`);
    geometria = parsearKml(await entradaKml.async('text'));
  } else if (extension === 'fit') {
    geometria = await parsearFit(await archivo.arrayBuffer());
  } else {
    const texto = await archivo.text();
    if (extension === 'gpx') geometria = parsearGpx(texto);
    else if (extension === 'kml') geometria = parsearKml(texto);
    else if (extension === 'tcx') geometria = parsearTcx(texto);
    else if (extension === 'geojson' || extension === 'json') geometria = parsearGeoJson(texto);
    else {
      throw new Error(
        `Formato no admitido en «${archivo.name}». Usa GPX, KML, KMZ, GeoJSON, TCX o FIT.`,
      );
    }
  }

  if (geometria.lineas.length === 0 && geometria.puntos.length === 0) {
    throw new Error(`No se ha encontrado ninguna ruta ni punto en «${archivo.name}».`);
  }

  return {
    id: nuevoId('capa'),
    nombre: nombreBase || 'Capa',
    visible: true,
    color: COLORES_CAPA[indiceColor % COLORES_CAPA.length],
    grosor: 3.5,
    opacidad: 0.95,
    lineas: geometria.lineas,
    puntos: geometria.puntos,
  };
}

/** Límites [oeste, sur, este, norte] de una capa, para encuadrarla. */
export function limitesCapa(capa: CapaUsuario): [number, number, number, number] | null {
  let oeste = Infinity, sur = Infinity, este = -Infinity, norte = -Infinity;
  const visitar = (lng: number, lat: number) => {
    oeste = Math.min(oeste, lng); este = Math.max(este, lng);
    sur = Math.min(sur, lat); norte = Math.max(norte, lat);
  };
  for (const linea of capa.lineas) for (const [lng, lat] of linea) visitar(lng, lat);
  for (const p of capa.puntos) visitar(p.lng, p.lat);
  if (!Number.isFinite(oeste)) return null;
  if (oeste === este) { oeste -= 0.01; este += 0.01; }
  if (sur === norte) { sur -= 0.01; norte += 0.01; }
  return [oeste, sur, este, norte];
}

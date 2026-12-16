// Buscador de lugares gratuito y sin clave, pensado para navegador.
//
// Photon (komoot) empezó a devolver 403 sin cabecera CORS para el origen
// de producción, así que se sustituye por dos proveedores comprobados
// con Origin: https://mapaitor.pages.dev (200 + Access-Control-Allow-Origin: *):
//
// - Open-Meteo Geocoding (datos GeoNames): autocompletado de ciudades,
//   pueblos y lugares mientras se escribe, en español.
// - Nominatim (OpenStreetMap): búsqueda exacta de calles y lugares
//   concretos SOLO cuando el usuario pulsa Intro. Su política de uso
//   prohíbe el autocompletado y limita a 1 petición/segundo para toda
//   la aplicación; por eso aquí hay caché y espera mínima entre llamadas.

export interface ResultadoLugar {
  nombre: string;
  detalle: string;
  lng: number;
  lat: number;
  zoom?: number;
  /** [oeste, norte, este, sur] si el proveedor da extensión. */
  extension?: [number, number, number, number];
}

export function urlOpenMeteo(texto: string): string {
  const parametros = new URLSearchParams({
    name: texto,
    count: '7',
    language: 'es',
    format: 'json',
  });
  return `https://geocoding-api.open-meteo.com/v1/search?${parametros}`;
}

export function urlNominatim(texto: string): string {
  const parametros = new URLSearchParams({
    q: texto,
    format: 'jsonv2',
    limit: '7',
    'accept-language': 'es',
    countrycodes: 'es,pt,fr,ad',
  });
  return `https://nominatim.openstreetmap.org/search?${parametros}`;
}

interface ResultadoOpenMeteo {
  name?: string;
  latitude?: number;
  longitude?: number;
  feature_code?: string;
  country_code?: string;
  country?: string;
  admin1?: string;
  admin2?: string;
  admin3?: string;
  admin4?: string;
  population?: number;
}

function zoomSegunTipo(codigo: string | undefined, poblacion: number | undefined): number {
  if (codigo === 'PPLC') return 11;
  if (codigo === 'PPLA' || codigo === 'PPLA2') return 12.5;
  if (codigo === 'PPLA3' || codigo === 'PPLA4') return 13.5;
  if (codigo === 'PPLX') return 14;
  if ((poblacion ?? 0) > 100000) return 12.5;
  if ((poblacion ?? 0) > 20000) return 13;
  return 13.5;
}

export function parsearOpenMeteo(datos: unknown): ResultadoLugar[] {
  const resultados = (datos as { results?: ResultadoOpenMeteo[] } | null)?.results;
  if (!Array.isArray(resultados)) return [];
  const lugares: (ResultadoLugar & { esEspana: boolean })[] = [];
  for (const r of resultados) {
    if (!r.name || typeof r.latitude !== 'number' || typeof r.longitude !== 'number') continue;
    const detalle = [r.admin3, r.admin2, r.admin1, r.country]
      .map((v) => v?.replace(/^Comunidad Autónoma de /, '').replace(/^Provincia de /, ''))
      .filter((v, i, arr): v is string =>
        Boolean(v) && v !== r.name && arr.indexOf(v) === i)
      .join(', ');
    lugares.push({
      nombre: r.name,
      detalle,
      lng: r.longitude,
      lat: r.latitude,
      zoom: zoomSegunTipo(r.feature_code, r.population),
      esEspana: r.country_code === 'ES',
    });
  }
  // España primero, conservando el orden del proveedor dentro de cada grupo.
  return lugares
    .sort((a, b) => Number(b.esEspana) - Number(a.esEspana))
    .map(({ esEspana: _es, ...resto }) => resto);
}

interface ResultadoNominatim {
  lat?: string;
  lon?: string;
  name?: string;
  display_name?: string;
  boundingbox?: string[];
}

export function parsearNominatim(datos: unknown): ResultadoLugar[] {
  if (!Array.isArray(datos)) return [];
  const lugares: ResultadoLugar[] = [];
  for (const r of datos as ResultadoNominatim[]) {
    const lat = Number(r.lat);
    const lng = Number(r.lon);
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) continue;
    const partes = (r.display_name ?? '').split(',').map((p) => p.trim()).filter(Boolean);
    const nombre = r.name?.trim() || partes[0] || 'Lugar';
    const detalle = partes.filter((p) => p !== nombre).slice(0, 3).join(', ');
    let extension: ResultadoLugar['extension'];
    if (Array.isArray(r.boundingbox) && r.boundingbox.length === 4) {
      const [sur, norte, oeste, este] = r.boundingbox.map(Number);
      if ([sur, norte, oeste, este].every(Number.isFinite) && este > oeste && norte > sur) {
        extension = [oeste, norte, este, sur];
      }
    }
    lugares.push({ nombre, detalle, lng, lat, zoom: 15, extension });
  }
  return lugares;
}

const cache = new Map<string, ResultadoLugar[]>();
let ultimaLlamadaNominatim = 0;

async function pedirJson(url: string): Promise<unknown> {
  const respuesta = await fetch(url, { headers: { Accept: 'application/json' } });
  if (!respuesta.ok) throw new Error(`HTTP ${respuesta.status}`);
  return respuesta.json();
}

/** Autocompletado de lugares mientras se escribe (Open-Meteo). */
export async function buscarLugares(texto: string): Promise<ResultadoLugar[]> {
  const clave = `om:${texto.trim().toLowerCase()}`;
  const enCache = cache.get(clave);
  if (enCache) return enCache;
  const resultados = parsearOpenMeteo(await pedirJson(urlOpenMeteo(texto.trim())));
  cache.set(clave, resultados);
  return resultados;
}

/**
 * Búsqueda exacta (calles, lugares concretos) con Nominatim.
 * Solo debe llamarse cuando el usuario la pide expresamente (Intro),
 * nunca como autocompletado: es lo que exige su política de uso.
 */
export async function buscarExacto(texto: string): Promise<ResultadoLugar[]> {
  const clave = `nom:${texto.trim().toLowerCase()}`;
  const enCache = cache.get(clave);
  if (enCache) return enCache;
  const espera = 1100 - (Date.now() - ultimaLlamadaNominatim);
  if (espera > 0) await new Promise((r) => setTimeout(r, espera));
  ultimaLlamadaNominatim = Date.now();
  const resultados = parsearNominatim(await pedirJson(urlNominatim(texto.trim())));
  cache.set(clave, resultados);
  return resultados;
}

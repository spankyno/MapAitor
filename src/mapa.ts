// Construcción del estilo vectorial de MapLibre a partir de una
// definición de estilo de MapAitor. Fuente principal: OpenFreeMap
// (datos OpenStreetMap, esquema OpenMapTiles), gratuita y sin clave.
// Fuente alternativa de emergencia: VersaTiles (datos OpenStreetMap,
// esquema Shortbread), también gratuita y sin clave; solo entra si
// OpenFreeMap no responde (ver fuente-mapa.ts). Los 28 estilos son los
// mismos: cambia el mapeo de capas/clases, no la paleta ni los patrones.

import type { Map as MapaLibre, StyleSpecification } from 'maplibre-gl';
import type { DensidadEtiquetas, Estado, Paleta } from './estado';
import type { Estilo } from './estilos';
import { generarPatron, idPatron, parsearIdPatron } from './patrones';

export const URL_TESELAS = 'https://tiles.openfreemap.org/planet';
export const URL_GLIFOS = 'https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf';
export const URL_TESELAS_ALTERNATIVA =
  'https://tiles.versatiles.org/tiles/osm-vector/{z}/{x}/{y}';
export const URL_GLIFOS_ALTERNATIVA =
  'https://tiles.versatiles.org/assets/glyphs/{fontstack}/{range}.pbf';
const FUENTE = 'base';
export const ID_FUENTE_BASE = FUENTE;

export type ProveedorMapa = 'openfreemap' | 'versatiles';

export const GRUPOS_OCULTABLES = {
  edificios: ['edificios', 'edificios-borde'],
  callesMenores: ['calles-menores', 'senderos'],
  etiquetas: [
    'etiquetas-lugar', 'etiquetas-barrio', 'etiquetas-calle',
    'etiquetas-agua', 'etiquetas-poi', 'etiquetas-cumbre',
  ],
  pois: ['etiquetas-poi'],
} as const;

function relleno(color: string, patron: Estilo['patrones']['agua'], opacidad = 1) {
  if (patron === 'ninguno') {
    return { 'fill-color': color, 'fill-opacity': opacidad };
  }
  return {
    'fill-color': color,
    'fill-opacity': opacidad * 0.55,
    'fill-pattern': idPatron(patron, color),
  };
}

export function construirEstiloMapa(
  estilo: Estilo,
  paleta: Paleta,
  ocultar: Estado['ocultar'],
  densidad: DensidadEtiquetas,
  proveedor: ProveedorMapa = 'openfreemap',
): StyleSpecification {
  const vt = proveedor === 'versatiles';
  // Nombre de capa y campo de clase según el esquema de cada fuente.
  const capa = (openMapTiles: string, shortbread: string) =>
    vt ? shortbread : openMapTiles;
  const campoClase = vt ? 'kind' : 'class';
  const enClases = (openMapTiles: string[], shortbread: string[]) => [
    'in', ['get', campoClase], ['literal', vt ? shortbread : openMapTiles],
  ];
  const esClase = (openMapTiles: string, shortbread: string) => [
    '==', ['get', campoClase], vt ? shortbread : openMapTiles,
  ];
  const fuenteRegular = vt ? 'noto_sans_regular' : 'Noto Sans Regular';
  const fuenteNegrita = vt ? 'noto_sans_bold' : 'Noto Sans Bold';
  // VersaTiles no publica una itálica Noto Sans: se degrada a regular.
  const fuenteItalica = vt ? 'noto_sans_regular' : 'Noto Sans Italic';
  const p = paleta;
  const halo = p.fondo;
  const zoomBarrio = densidad === 'pocas' ? 15 : densidad === 'muchas' ? 12 : 13.5;
  const zoomCalle = densidad === 'pocas' ? 16 : densidad === 'muchas' ? 13.5 : 15;
  const zoomPoi = densidad === 'pocas' ? 17 : densidad === 'muchas' ? 14.5 : 16;
  const visible = (oculto: boolean) => (oculto ? 'none' : 'visible') as 'none' | 'visible';

  const etiquetaBase = {
    'text-field': ['coalesce', ['get', vt ? 'name_es' : 'name:es'], ['get', 'name']],
    'text-font': [fuenteRegular],
    'text-max-width': 9,
  } as const;
  const pinturaEtiqueta = {
    'text-color': p.etiqueta,
    'text-halo-color': halo,
    'text-halo-width': 1.4,
  };

  return {
    version: 8,
    glyphs: vt ? URL_GLIFOS_ALTERNATIVA : URL_GLIFOS,
    sources: {
      [FUENTE]: vt
        ? {
            type: 'vector',
            tiles: [URL_TESELAS_ALTERNATIVA],
            minzoom: 0,
            maxzoom: 14,
            attribution: '© OpenStreetMap contributors',
          }
        : { type: 'vector', url: URL_TESELAS },
    },
    layers: [
      { id: 'fondo', type: 'background', paint: { 'background-color': p.fondo } },
      {
        id: 'suelo', type: 'fill', source: FUENTE, 'source-layer': capa('landuse', 'land'),
        filter: enClases(['residential', 'commercial', 'industrial', 'retail'], ['residential', 'commercial', 'retail', 'industrial', 'garages']),
        paint: { 'fill-color': p.edificio, 'fill-opacity': 0.35 },
      },
      {
        id: 'bosque', type: 'fill', source: FUENTE, 'source-layer': capa('landcover', 'land'),
        filter: esClase('wood', 'forest'),
        paint: relleno(p.bosque, estilo.patrones.parque, 0.85),
      },
      {
        id: 'verde', type: 'fill', source: FUENTE, 'source-layer': capa('landcover', 'land'),
        filter: enClases(['grass', 'farmland', 'wetland', 'sand'], ['grass', 'grassland', 'meadow', 'wet_meadow', 'farmland', 'farmyard', 'orchard', 'vineyard', 'allotments', 'garden', 'beach', 'sand', 'bog', 'marsh', 'swamp', 'heath', 'scrub']),
        paint: relleno(p.parque, estilo.patrones.parque, 0.7),
      },
      {
        id: 'parque', type: 'fill', source: FUENTE, 'source-layer': capa('park', 'land'),
        ...(vt ? { filter: enClases([], ['park', 'village_green', 'recreation_ground', 'playground', 'golf_course', 'cemetery', 'grave_yard']) } : {}),
        paint: relleno(p.parque, estilo.patrones.parque, 0.9),
      },
      ...(vt ? [{
        id: 'oceano', type: 'fill', source: FUENTE, 'source-layer': 'ocean',
        paint: relleno(p.agua, estilo.patrones.agua),
      }] : []),
      {
        id: 'agua', type: 'fill', source: FUENTE, 'source-layer': capa('water', 'water_polygons'),
        ...(vt ? { filter: enClases([], ['water', 'river', 'reservoir', 'basin', 'dock', 'glacier']) } : {}),
        paint: relleno(p.agua, estilo.patrones.agua),
      },
      {
        id: 'rios', type: 'line', source: FUENTE, 'source-layer': capa('waterway', 'water_lines'),
        paint: {
          'line-color': p.agua,
          'line-width': ['interpolate', ['linear'], ['zoom'], 10, 0.6, 16, 3],
        },
      },
      {
        id: 'edificios', type: 'fill', source: FUENTE, 'source-layer': capa('building', 'buildings'),
        minzoom: 13,
        layout: { visibility: visible(ocultar.edificios) },
        paint: relleno(p.edificio, estilo.patrones.edificio),
      },
      {
        id: 'edificios-borde', type: 'line', source: FUENTE, 'source-layer': capa('building', 'buildings'),
        minzoom: 14,
        layout: { visibility: visible(ocultar.edificios) },
        paint: { 'line-color': p.etiqueta, 'line-opacity': 0.35, 'line-width': 0.6 },
      },
      {
        id: 'senderos', type: 'line', source: FUENTE, 'source-layer': capa('transportation', 'streets'),
        filter: enClases(['path', 'track', 'footway', 'cycleway', 'steps'], ['path', 'track', 'footway', 'cycleway', 'steps']),
        layout: { visibility: visible(ocultar.callesMenores), 'line-cap': 'round' },
        paint: {
          'line-color': p.callePrincipal, 'line-opacity': 0.55,
          'line-dasharray': [2, 2],
          'line-width': ['interpolate', ['linear'], ['zoom'], 12, 0.5, 17, 1.6],
        },
      },
      {
        id: 'calles-menores', type: 'line', source: FUENTE, 'source-layer': capa('transportation', 'streets'),
        filter: enClases(['minor', 'service', 'unclassified', 'living_street', 'pedestrian'], ['residential', 'unclassified', 'service', 'living_street', 'pedestrian']),
        layout: { visibility: visible(ocultar.callesMenores), 'line-cap': 'round', 'line-join': 'round' },
        paint: {
          'line-color': p.calle,
          'line-width': ['interpolate', ['exponential', 1.6], ['zoom'], 10, 0.4, 14, 2.2, 18, 9],
        },
      },
      {
        id: 'calles-borde', type: 'line', source: FUENTE, 'source-layer': capa('transportation', 'streets'),
        filter: enClases(['primary', 'secondary', 'tertiary', 'trunk'], ['primary', 'secondary', 'tertiary', 'trunk']),
        layout: { 'line-cap': 'round', 'line-join': 'round' },
        paint: {
          'line-color': p.etiqueta, 'line-opacity': 0.28,
          'line-width': ['interpolate', ['exponential', 1.6], ['zoom'], 8, 0.8, 14, 4.6, 18, 16],
        },
      },
      {
        id: 'calles-principales', type: 'line', source: FUENTE, 'source-layer': capa('transportation', 'streets'),
        filter: enClases(['primary', 'secondary', 'tertiary', 'trunk'], ['primary', 'secondary', 'tertiary', 'trunk']),
        layout: { 'line-cap': 'round', 'line-join': 'round' },
        paint: {
          'line-color': p.callePrincipal,
          'line-width': ['interpolate', ['exponential', 1.6], ['zoom'], 8, 0.5, 14, 3.4, 18, 12],
        },
      },
      {
        id: 'autopistas', type: 'line', source: FUENTE, 'source-layer': capa('transportation', 'streets'),
        filter: esClase('motorway', 'motorway'),
        layout: { 'line-cap': 'round', 'line-join': 'round' },
        paint: {
          'line-color': p.callePrincipal,
          'line-width': ['interpolate', ['exponential', 1.6], ['zoom'], 6, 0.6, 12, 3, 18, 14],
        },
      },
      {
        id: 'ferrocarril', type: 'line', source: FUENTE, 'source-layer': capa('transportation', 'streets'),
        filter: enClases(['rail'], ['rail', 'light_rail', 'subway', 'tram', 'narrow_gauge']),
        paint: {
          'line-color': p.etiqueta, 'line-opacity': 0.5,
          'line-dasharray': [4, 3], 'line-width': 1.1,
        },
      },
      {
        id: 'limites', type: 'line', source: FUENTE, 'source-layer': capa('boundary', 'boundaries'),
        filter: ['<=', ['get', 'admin_level'], 6],
        paint: {
          'line-color': p.etiqueta, 'line-opacity': 0.4,
          'line-dasharray': [6, 4], 'line-width': 1,
        },
      },
      {
        id: 'etiquetas-agua', type: 'symbol', source: FUENTE, 'source-layer': capa('water_name', 'water_polygons_labels'),
        layout: {
          ...etiquetaBase, visibility: visible(ocultar.etiquetas),
          'text-size': 12, 'text-font': [fuenteItalica],
        },
        paint: { ...pinturaEtiqueta, 'text-color': p.agua },
      },
      ...(vt ? [{
        id: 'etiquetas-rio', type: 'symbol', source: FUENTE,
        'source-layer': 'water_lines_labels',
        layout: {
          ...etiquetaBase, visibility: visible(ocultar.etiquetas),
          'symbol-placement': 'line', 'text-size': 11,
        },
        paint: { ...pinturaEtiqueta, 'text-color': p.agua },
      }] : []),
      {
        id: 'etiquetas-calle', type: 'symbol', source: FUENTE,
        'source-layer': capa('transportation_name', 'street_labels'), minzoom: zoomCalle,
        layout: {
          ...etiquetaBase, visibility: visible(ocultar.etiquetas),
          'symbol-placement': 'line', 'text-size': 11,
        },
        paint: pinturaEtiqueta,
      },
      {
        id: 'etiquetas-poi', type: 'symbol', source: FUENTE, 'source-layer': capa('poi', 'pois'),
        minzoom: zoomPoi,
        layout: {
          ...etiquetaBase,
          visibility: visible(ocultar.etiquetas || ocultar.pois),
          'text-size': 11,
        },
        paint: { ...pinturaEtiqueta, 'text-opacity': 0.85 },
      },
      {
        id: 'etiquetas-cumbre', type: 'symbol', source: FUENTE, 'source-layer': capa('mountain_peak', 'mountain_peaks'),
        minzoom: 11,
        layout: {
          ...etiquetaBase, visibility: visible(ocultar.etiquetas), 'text-size': 11,
        },
        paint: pinturaEtiqueta,
      },
      {
        id: 'etiquetas-barrio', type: 'symbol', source: FUENTE, 'source-layer': capa('place', 'place_labels'),
        minzoom: zoomBarrio,
        filter: enClases(['suburb', 'neighbourhood', 'village', 'hamlet'], ['suburb', 'neighbourhood', 'quarter', 'village', 'hamlet']),
        layout: {
          ...etiquetaBase, visibility: visible(ocultar.etiquetas), 'text-size': 12,
        },
        paint: pinturaEtiqueta,
      },
      {
        id: 'etiquetas-lugar', type: 'symbol', source: FUENTE, 'source-layer': capa('place', 'place_labels'),
        filter: enClases(['city', 'town', 'state', 'country'], ['city', 'town', 'capital', 'state_capital', 'state', 'country']),
        layout: {
          ...etiquetaBase, visibility: visible(ocultar.etiquetas),
          'text-font': [fuenteNegrita],
          'text-size': ['interpolate', ['linear'], ['zoom'], 6, 12, 12, 17, 16, 21],
          'text-letter-spacing': 0.04,
        },
        paint: pinturaEtiqueta,
      },
    ],
  } as StyleSpecification;
}

/** Estilo neutro para el modo «mapa plano». */
export function construirEstiloPlano(proveedor: ProveedorMapa = 'openfreemap'): StyleSpecification {
  const neutro: Estilo = {
    id: 'plano', nombre: 'Plano',
    paleta: {
      fondo: '#f2f2f0', agua: '#a9cbe8', parque: '#cfe3c0', bosque: '#b7d3a8',
      edificio: '#e3ded4', calle: '#ffffff', callePrincipal: '#f7c873', etiqueta: '#444444',
    },
    patrones: { agua: 'ninguno', parque: 'ninguno', edificio: 'ninguno' },
    fuente: 'sans', filtroMiniatura: '', tinteMiniatura: '',
  };
  return construirEstiloMapa(
    neutro, neutro.paleta,
    { edificios: false, callesMenores: false, etiquetas: false, pois: false },
    'normal',
    proveedor,
  );
}

/** Genera los patrones de relleno cuando MapLibre los pide. */
export function registrarPatrones(mapa: MapaLibre): void {
  mapa.on('styleimagemissing', (evento) => {
    const datos = parsearIdPatron(evento.id);
    if (!datos || mapa.hasImage(evento.id)) return;
    try {
      mapa.addImage(evento.id, generarPatron(datos.tipo, datos.color));
    } catch {
      // Si el patrón falla, el relleno de color ya está aplicado debajo.
    }
  });
}

export function aplicarOcultos(mapa: MapaLibre, ocultar: Estado['ocultar']): void {
  const grupos: [keyof Estado['ocultar'], readonly string[]][] = [
    ['edificios', GRUPOS_OCULTABLES.edificios],
    ['callesMenores', GRUPOS_OCULTABLES.callesMenores],
    ['etiquetas', GRUPOS_OCULTABLES.etiquetas],
    ['pois', GRUPOS_OCULTABLES.pois],
  ];
  for (const [clave, capas] of grupos) {
    for (const capa of capas) {
      if (!mapa.getLayer(capa)) continue;
      const oculto = ocultar[clave] || (clave === 'pois' && ocultar.etiquetas);
      mapa.setLayoutProperty(capa, 'visibility', oculto ? 'none' : 'visible');
    }
  }
}

export function aplicarDensidad(mapa: MapaLibre, densidad: DensidadEtiquetas): void {
  const ajustes: [string, number][] = [
    ['etiquetas-barrio', densidad === 'pocas' ? 15 : densidad === 'muchas' ? 12 : 13.5],
    ['etiquetas-calle', densidad === 'pocas' ? 16 : densidad === 'muchas' ? 13.5 : 15],
    ['etiquetas-poi', densidad === 'pocas' ? 17 : densidad === 'muchas' ? 14.5 : 16],
  ];
  for (const [capa, minzoom] of ajustes) {
    if (mapa.getLayer(capa)) mapa.setLayerZoomRange(capa, minzoom, 24);
  }
}

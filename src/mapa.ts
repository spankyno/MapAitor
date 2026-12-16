// Construcción del estilo vectorial de MapLibre a partir de una
// definición de estilo de MapAitor. Teselas gratuitas de OpenFreeMap
// (datos OpenStreetMap, esquema OpenMapTiles), sin clave.

import type { Map as MapaLibre, StyleSpecification } from 'maplibre-gl';
import type { DensidadEtiquetas, Estado, Paleta } from './estado';
import type { Estilo } from './estilos';
import { generarPatron, idPatron, parsearIdPatron } from './patrones';

export const URL_TESELAS = 'https://tiles.openfreemap.org/planet';
export const URL_GLIFOS = 'https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf';
const FUENTE = 'openfreemap';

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
): StyleSpecification {
  const p = paleta;
  const halo = p.fondo;
  const zoomBarrio = densidad === 'pocas' ? 15 : densidad === 'muchas' ? 12 : 13.5;
  const zoomCalle = densidad === 'pocas' ? 16 : densidad === 'muchas' ? 13.5 : 15;
  const zoomPoi = densidad === 'pocas' ? 17 : densidad === 'muchas' ? 14.5 : 16;
  const visible = (oculto: boolean) => (oculto ? 'none' : 'visible') as 'none' | 'visible';

  const etiquetaBase = {
    'text-field': ['coalesce', ['get', 'name:es'], ['get', 'name']],
    'text-font': ['Noto Sans Regular'],
    'text-max-width': 9,
  } as const;
  const pinturaEtiqueta = {
    'text-color': p.etiqueta,
    'text-halo-color': halo,
    'text-halo-width': 1.4,
  };

  return {
    version: 8,
    glyphs: URL_GLIFOS,
    sources: {
      [FUENTE]: { type: 'vector', url: URL_TESELAS },
    },
    layers: [
      { id: 'fondo', type: 'background', paint: { 'background-color': p.fondo } },
      {
        id: 'suelo', type: 'fill', source: FUENTE, 'source-layer': 'landuse',
        filter: ['in', ['get', 'class'], ['literal', ['residential', 'commercial', 'industrial', 'retail']]],
        paint: { 'fill-color': p.edificio, 'fill-opacity': 0.35 },
      },
      {
        id: 'bosque', type: 'fill', source: FUENTE, 'source-layer': 'landcover',
        filter: ['==', ['get', 'class'], 'wood'],
        paint: relleno(p.bosque, estilo.patrones.parque, 0.85),
      },
      {
        id: 'verde', type: 'fill', source: FUENTE, 'source-layer': 'landcover',
        filter: ['in', ['get', 'class'], ['literal', ['grass', 'farmland', 'wetland', 'sand']]],
        paint: relleno(p.parque, estilo.patrones.parque, 0.7),
      },
      {
        id: 'parque', type: 'fill', source: FUENTE, 'source-layer': 'park',
        paint: relleno(p.parque, estilo.patrones.parque, 0.9),
      },
      {
        id: 'agua', type: 'fill', source: FUENTE, 'source-layer': 'water',
        paint: relleno(p.agua, estilo.patrones.agua),
      },
      {
        id: 'rios', type: 'line', source: FUENTE, 'source-layer': 'waterway',
        paint: {
          'line-color': p.agua,
          'line-width': ['interpolate', ['linear'], ['zoom'], 10, 0.6, 16, 3],
        },
      },
      {
        id: 'edificios', type: 'fill', source: FUENTE, 'source-layer': 'building',
        minzoom: 13,
        layout: { visibility: visible(ocultar.edificios) },
        paint: relleno(p.edificio, estilo.patrones.edificio),
      },
      {
        id: 'edificios-borde', type: 'line', source: FUENTE, 'source-layer': 'building',
        minzoom: 14,
        layout: { visibility: visible(ocultar.edificios) },
        paint: { 'line-color': p.etiqueta, 'line-opacity': 0.35, 'line-width': 0.6 },
      },
      {
        id: 'senderos', type: 'line', source: FUENTE, 'source-layer': 'transportation',
        filter: ['in', ['get', 'class'], ['literal', ['path', 'track', 'footway', 'cycleway', 'steps']]],
        layout: { visibility: visible(ocultar.callesMenores), 'line-cap': 'round' },
        paint: {
          'line-color': p.callePrincipal, 'line-opacity': 0.55,
          'line-dasharray': [2, 2],
          'line-width': ['interpolate', ['linear'], ['zoom'], 12, 0.5, 17, 1.6],
        },
      },
      {
        id: 'calles-menores', type: 'line', source: FUENTE, 'source-layer': 'transportation',
        filter: ['in', ['get', 'class'], ['literal', ['minor', 'service', 'unclassified', 'living_street', 'pedestrian']]],
        layout: { visibility: visible(ocultar.callesMenores), 'line-cap': 'round', 'line-join': 'round' },
        paint: {
          'line-color': p.calle,
          'line-width': ['interpolate', ['exponential', 1.6], ['zoom'], 10, 0.4, 14, 2.2, 18, 9],
        },
      },
      {
        id: 'calles-borde', type: 'line', source: FUENTE, 'source-layer': 'transportation',
        filter: ['in', ['get', 'class'], ['literal', ['primary', 'secondary', 'tertiary', 'trunk']]],
        layout: { 'line-cap': 'round', 'line-join': 'round' },
        paint: {
          'line-color': p.etiqueta, 'line-opacity': 0.28,
          'line-width': ['interpolate', ['exponential', 1.6], ['zoom'], 8, 0.8, 14, 4.6, 18, 16],
        },
      },
      {
        id: 'calles-principales', type: 'line', source: FUENTE, 'source-layer': 'transportation',
        filter: ['in', ['get', 'class'], ['literal', ['primary', 'secondary', 'tertiary', 'trunk']]],
        layout: { 'line-cap': 'round', 'line-join': 'round' },
        paint: {
          'line-color': p.callePrincipal,
          'line-width': ['interpolate', ['exponential', 1.6], ['zoom'], 8, 0.5, 14, 3.4, 18, 12],
        },
      },
      {
        id: 'autopistas', type: 'line', source: FUENTE, 'source-layer': 'transportation',
        filter: ['==', ['get', 'class'], 'motorway'],
        layout: { 'line-cap': 'round', 'line-join': 'round' },
        paint: {
          'line-color': p.callePrincipal,
          'line-width': ['interpolate', ['exponential', 1.6], ['zoom'], 6, 0.6, 12, 3, 18, 14],
        },
      },
      {
        id: 'ferrocarril', type: 'line', source: FUENTE, 'source-layer': 'transportation',
        filter: ['==', ['get', 'class'], 'rail'],
        paint: {
          'line-color': p.etiqueta, 'line-opacity': 0.5,
          'line-dasharray': [4, 3], 'line-width': 1.1,
        },
      },
      {
        id: 'limites', type: 'line', source: FUENTE, 'source-layer': 'boundary',
        filter: ['<=', ['get', 'admin_level'], 6],
        paint: {
          'line-color': p.etiqueta, 'line-opacity': 0.4,
          'line-dasharray': [6, 4], 'line-width': 1,
        },
      },
      {
        id: 'etiquetas-agua', type: 'symbol', source: FUENTE, 'source-layer': 'water_name',
        layout: {
          ...etiquetaBase, visibility: visible(ocultar.etiquetas),
          'text-size': 12, 'text-font': ['Noto Sans Italic'],
        },
        paint: { ...pinturaEtiqueta, 'text-color': p.agua },
      },
      {
        id: 'etiquetas-calle', type: 'symbol', source: FUENTE,
        'source-layer': 'transportation_name', minzoom: zoomCalle,
        layout: {
          ...etiquetaBase, visibility: visible(ocultar.etiquetas),
          'symbol-placement': 'line', 'text-size': 11,
        },
        paint: pinturaEtiqueta,
      },
      {
        id: 'etiquetas-poi', type: 'symbol', source: FUENTE, 'source-layer': 'poi',
        minzoom: zoomPoi,
        layout: {
          ...etiquetaBase,
          visibility: visible(ocultar.etiquetas || ocultar.pois),
          'text-size': 11,
        },
        paint: { ...pinturaEtiqueta, 'text-opacity': 0.85 },
      },
      {
        id: 'etiquetas-cumbre', type: 'symbol', source: FUENTE, 'source-layer': 'mountain_peak',
        minzoom: 11,
        layout: {
          ...etiquetaBase, visibility: visible(ocultar.etiquetas), 'text-size': 11,
        },
        paint: pinturaEtiqueta,
      },
      {
        id: 'etiquetas-barrio', type: 'symbol', source: FUENTE, 'source-layer': 'place',
        minzoom: zoomBarrio,
        filter: ['in', ['get', 'class'], ['literal', ['suburb', 'neighbourhood', 'village', 'hamlet']]],
        layout: {
          ...etiquetaBase, visibility: visible(ocultar.etiquetas), 'text-size': 12,
        },
        paint: pinturaEtiqueta,
      },
      {
        id: 'etiquetas-lugar', type: 'symbol', source: FUENTE, 'source-layer': 'place',
        filter: ['in', ['get', 'class'], ['literal', ['city', 'town', 'state', 'country']]],
        layout: {
          ...etiquetaBase, visibility: visible(ocultar.etiquetas),
          'text-font': ['Noto Sans Bold'],
          'text-size': ['interpolate', ['linear'], ['zoom'], 6, 12, 12, 17, 16, 21],
          'text-letter-spacing': 0.04,
        },
        paint: pinturaEtiqueta,
      },
    ],
  } as StyleSpecification;
}

/** Estilo neutro para el modo «mapa plano». */
export function construirEstiloPlano(): StyleSpecification {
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

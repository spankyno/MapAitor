import { describe, expect, it } from 'vitest';
import {
  parsearNominatim, parsearOpenMeteo, urlNominatim, urlOpenMeteo,
} from '../src/buscador';

describe('URL de búsqueda', () => {
  it('Open-Meteo pide lugares en español', () => {
    const url = new URL(urlOpenMeteo('Salamanca'));
    expect(url.origin).toBe('https://geocoding-api.open-meteo.com');
    expect(url.searchParams.get('name')).toBe('Salamanca');
    expect(url.searchParams.get('language')).toBe('es');
  });

  it('Nominatim pide búsqueda exacta en español y entorno cercano', () => {
    const url = new URL(urlNominatim('Calle Mayor, Burgos'));
    expect(url.origin).toBe('https://nominatim.openstreetmap.org');
    expect(url.searchParams.get('q')).toBe('Calle Mayor, Burgos');
    expect(url.searchParams.get('accept-language')).toBe('es');
    expect(url.searchParams.get('countrycodes')).toContain('es');
  });
});

describe('parseo Open-Meteo', () => {
  // Respuesta real recortada de la API para «Salamanca».
  const respuesta = {
    results: [
      {
        name: 'Salamanca', latitude: 40.96882, longitude: -5.66388,
        feature_code: 'PPLA2', country_code: 'ES', country: 'España',
        admin1: 'Comunidad Autónoma de Castilla y León',
        admin2: 'Provincia de Salamanca', admin3: 'Salamanca',
        population: 144825,
      },
      {
        name: 'Salamanca', latitude: 20.56979, longitude: -101.1977,
        feature_code: 'PPLA2', country_code: 'MX', country: 'México',
        admin1: 'Estado de Guanajuato', population: 160682,
      },
      { name: 'Sin coordenadas' },
    ],
  };

  it('pone España primero y da contexto administrativo limpio', () => {
    const resultados = parsearOpenMeteo(respuesta);
    expect(resultados).toHaveLength(2);
    expect(resultados[0].nombre).toBe('Salamanca');
    expect(resultados[0].lat).toBeCloseTo(40.96882);
    expect(resultados[0].lng).toBeCloseTo(-5.66388);
    expect(resultados[0].detalle).toContain('Castilla y León');
    expect(resultados[0].detalle).not.toContain('Comunidad Autónoma');
    expect(resultados[0].zoom).toBeGreaterThan(10);
    expect(resultados[1].detalle).toContain('México');
  });

  it('sin resultados devuelve lista vacía, no explota', () => {
    expect(parsearOpenMeteo({})).toEqual([]);
    expect(parsearOpenMeteo(null)).toEqual([]);
    expect(parsearOpenMeteo({ results: 'basura' })).toEqual([]);
  });
});

describe('parseo Nominatim', () => {
  it('extrae nombre, detalle y extensión en orden [oeste, norte, este, sur]', () => {
    const resultados = parsearNominatim([
      {
        lat: '40.9651572', lon: '-5.6640182', name: 'Salamanca',
        display_name: 'Salamanca, Castilla y León, España',
        boundingbox: ['40.9146276', '41.0095', '-5.7396', '-5.5731'],
      },
      { lat: 'no-es-numero', lon: '0', display_name: 'Basura' },
    ]);
    expect(resultados).toHaveLength(1);
    expect(resultados[0].nombre).toBe('Salamanca');
    expect(resultados[0].detalle).toBe('Castilla y León, España');
    expect(resultados[0].extension).toEqual([-5.7396, 41.0095, -5.5731, 40.9146276]);
  });

  it('sin boundingbox válido no inventa extensión', () => {
    const resultados = parsearNominatim([
      { lat: '42.34', lon: '-3.68', name: 'Calle Mayor', display_name: 'Calle Mayor, Burgos, España' },
    ]);
    expect(resultados[0].extension).toBeUndefined();
    expect(resultados[0].zoom).toBe(15);
    expect(parsearNominatim('basura')).toEqual([]);
  });
});

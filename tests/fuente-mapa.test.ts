import { describe, expect, it } from 'vitest';
import {
  DetectorFuente, ERRORES_PARA_ALTERNATIVA, clasificarErrorFuente,
  esCargaPositiva, esErrorDeFuente,
} from '../src/fuente-mapa';
import { ESTILOS, obtenerEstilo, paletaEfectiva } from '../src/estilos';
import {
  ID_FUENTE_BASE, construirEstiloMapa, construirEstiloPlano,
} from '../src/mapa';

const OCULTAR = {
  edificios: false, callesMenores: false, etiquetas: false, pois: false,
};

describe('detector de fuente alternativa', () => {
  it('un error aislado no cambia la fuente', () => {
    const d = new DetectorFuente();
    expect(d.registrarError(1_000)).toBe('ninguna');
    expect(d.proveedor).toBe('openfreemap');
  });

  it('errores repetidos en la ventana activan VersaTiles', () => {
    const d = new DetectorFuente();
    let accion = 'ninguna';
    for (let i = 0; i < ERRORES_PARA_ALTERNATIVA; i += 1) {
      accion = d.registrarError(1_000 + i * 100);
    }
    expect(accion).toBe('activar-alternativa');
    expect(d.proveedor).toBe('versatiles');
  });

  it('errores espaciados fuera de la ventana no activan nada', () => {
    const d = new DetectorFuente();
    for (let i = 0; i < 6; i += 1) {
      expect(d.registrarError(i * 20_000)).toBe('ninguna');
    }
    expect(d.proveedor).toBe('openfreemap');
  });

  it('sin teselas en el plazo se activa; con teselas cargadas, no', () => {
    const sin = new DetectorFuente();
    expect(sin.comprobarPlazo()).toBe('activar-alternativa');
    const con = new DetectorFuente();
    con.registrarCarga();
    expect(con.comprobarPlazo()).toBe('ninguna');
    expect(con.proveedor).toBe('openfreemap');
  });

  it('no oscila: en la alternativa, fallar avisa una sola vez', () => {
    const d = new DetectorFuente();
    expect(d.forzarAlternativa()).toBe('activar-alternativa');
    expect(d.forzarAlternativa()).toBe('ninguna');
    let accion = 'ninguna';
    for (let i = 0; i < ERRORES_PARA_ALTERNATIVA; i += 1) {
      accion = d.registrarError(5_000 + i);
    }
    expect(accion).toBe('avisar-sin-mapa');
    for (let i = 0; i < ERRORES_PARA_ALTERNATIVA; i += 1) {
      accion = d.registrarError(6_000 + i);
    }
    expect(accion).toBe('ninguna');
    expect(d.proveedor).toBe('versatiles');
  });

  it('arranque en frío: sin carga positiva, el plazo escala aunque apenas haya errores', () => {
    // Fuente caída antes de abrir: TileJSON y glifos fallan (2
    // errores, bajo el umbral) y nunca se piden teselas. Al vencer
    // el plazo tiene que entrar la alternativa igualmente.
    const d = new DetectorFuente();
    expect(d.registrarError(1_000, 'glifos')).toBe('ninguna');
    expect(d.registrarError(1_100, 'tesela')).toBe('ninguna');
    expect(d.haCargado).toBe(false);
    expect(d.comprobarPlazo()).toBe('activar-alternativa');
    expect(d.proveedor).toBe('versatiles');
  });

  it('error de TileJSON sin carga previa escala al momento', () => {
    const d = new DetectorFuente();
    expect(d.registrarError(1_000, 'metadatos')).toBe('activar-alternativa');
    expect(d.proveedor).toBe('versatiles');
  });

  it('con carga positiva, un error de metadatos o glifos aislado no cambia la fuente', () => {
    const d = new DetectorFuente();
    d.registrarCarga();
    expect(d.registrarError(1_000, 'metadatos')).toBe('ninguna');
    expect(d.registrarError(1_100, 'glifos')).toBe('ninguna');
    expect(d.comprobarPlazo()).toBe('ninguna');
    expect(d.proveedor).toBe('openfreemap');
  });

  it('si la alternativa también cae en frío, avisa una sola vez', () => {
    const d = new DetectorFuente();
    expect(d.registrarError(1_000, 'metadatos')).toBe('activar-alternativa');
    // VersaTiles tampoco responde: sin carga positiva al plazo.
    expect(d.haCargado).toBe(false);
    expect(d.comprobarPlazo()).toBe('avisar-sin-mapa');
    expect(d.comprobarPlazo()).toBe('ninguna');
    expect(d.proveedor).toBe('versatiles');
  });

  it('clasifica metadatos, glifos y teselas por la URL del error', () => {
    const err = (url: string) => ({
      error: { message: `AJAXError: Failed to fetch (0): ${url}` },
    });
    expect(clasificarErrorFuente(
      err('https://tiles.openfreemap.org/planet'), 'openfreemap',
    )).toBe('metadatos');
    expect(clasificarErrorFuente(
      err('https://tiles.openfreemap.org/planet/12/2048/1512.pbf'),
      'openfreemap',
    )).toBe('tesela');
    expect(clasificarErrorFuente(
      err('https://tiles.openfreemap.org/fonts/Noto%20Sans%20Regular/0-255.pbf'),
      'openfreemap',
    )).toBe('glifos');
    expect(clasificarErrorFuente(
      err('https://tiles.versatiles.org/assets/glyphs/noto_sans_regular/0-255.pbf'),
      'versatiles',
    )).toBe('glifos');
    expect(clasificarErrorFuente(
      err('https://tiles.versatiles.org/tiles/osm-vector/12/2048/1512'),
      'versatiles',
    )).toBe('tesela');
    // Conexión rechazada: el error no trae URL. En OpenFreeMap un
    // error de la fuente sin carga previa solo puede ser el
    // TileJSON; en VersaTiles sería una tesela.
    const sinUrl = {
      sourceId: ID_FUENTE_BASE,
      error: { message: 'TypeError: Failed to fetch' },
    };
    expect(clasificarErrorFuente(
      sinUrl, 'openfreemap', ID_FUENTE_BASE,
    )).toBe('metadatos');
    expect(clasificarErrorFuente(
      sinUrl, 'versatiles', ID_FUENTE_BASE,
    )).toBe('tesela');
  });

  it('solo la evidencia positiva cuenta como carga', () => {
    const base = { sourceId: ID_FUENTE_BASE };
    // Tesela cargada: vale en ambas fuentes.
    expect(esCargaPositiva(
      { ...base, tile: { state: 'loaded' } }, ID_FUENTE_BASE, 'openfreemap',
    )).toBe(true);
    expect(esCargaPositiva(
      { ...base, tile: { state: 'loaded' } }, ID_FUENTE_BASE, 'versatiles',
    )).toBe(true);
    // Tesela en error o sin tesela: no prueba nada (areTilesLoaded
    // daría true por vacuidad en este caso).
    expect(esCargaPositiva(
      { ...base, tile: { state: 'errored' } }, ID_FUENTE_BASE, 'openfreemap',
    )).toBe(false);
    expect(esCargaPositiva(
      { ...base, sourceDataType: 'idle' }, ID_FUENTE_BASE, 'openfreemap',
    )).toBe(false);
    // TileJSON recibido: prueba en OpenFreeMap (va por red), no en
    // VersaTiles (plantilla directa, sin petición de metadatos).
    expect(esCargaPositiva(
      { ...base, sourceDataType: 'metadata' }, ID_FUENTE_BASE, 'openfreemap',
    )).toBe(true);
    expect(esCargaPositiva(
      { ...base, sourceDataType: 'metadata' }, ID_FUENTE_BASE, 'versatiles',
    )).toBe(false);
    // Otra fuente no cuenta.
    expect(esCargaPositiva(
      { sourceId: 'otra', tile: { state: 'loaded' } },
      ID_FUENTE_BASE, 'openfreemap',
    )).toBe(false);
  });

  it('reconoce errores de la fuente activa y no otros', () => {
    expect(esErrorDeFuente(
      { sourceId: ID_FUENTE_BASE }, ID_FUENTE_BASE, 'openfreemap',
    )).toBe(true);
    expect(esErrorDeFuente(
      { error: { message: 'AJAXError: https://tiles.openfreemap.org/planet' } },
      ID_FUENTE_BASE, 'openfreemap',
    )).toBe(true);
    expect(esErrorDeFuente(
      { error: { message: 'AJAXError: https://tiles.versatiles.org/tiles' } },
      ID_FUENTE_BASE, 'openfreemap',
    )).toBe(false);
    expect(esErrorDeFuente(
      { error: { message: 'otra cosa' } }, ID_FUENTE_BASE, 'versatiles',
    )).toBe(false);
  });
});

describe('estilo con ambos proveedores', () => {
  it('hay 28 estilos y todos se construyen con las dos fuentes', () => {
    expect(ESTILOS).toHaveLength(28);
    for (const estilo of ESTILOS) {
      for (const proveedor of ['openfreemap', 'versatiles'] as const) {
        const s = construirEstiloMapa(
          estilo, paletaEfectiva(estilo, {}), OCULTAR, 'normal', proveedor,
        );
        expect(s.layers.length).toBeGreaterThan(15);
        expect(Object.keys(s.sources)).toEqual([ID_FUENTE_BASE]);
      }
    }
  });

  it('OpenFreeMap usa OpenMapTiles y VersaTiles usa Shortbread', () => {
    const estilo = obtenerEstilo(ESTILOS[0].id);
    const paleta = paletaEfectiva(estilo, {});
    const of = construirEstiloMapa(estilo, paleta, OCULTAR, 'normal', 'openfreemap');
    const vt = construirEstiloMapa(estilo, paleta, OCULTAR, 'normal', 'versatiles');
    const capaDe = (s: typeof of, id: string) =>
      s.layers.find((l) => l.id === id) as { 'source-layer'?: string };
    expect(capaDe(of, 'agua')['source-layer']).toBe('water');
    expect(capaDe(vt, 'agua')['source-layer']).toBe('water_polygons');
    expect(capaDe(vt, 'oceano')['source-layer']).toBe('ocean');
    expect(capaDe(of, 'etiquetas-lugar')['source-layer']).toBe('place');
    expect(capaDe(vt, 'etiquetas-lugar')['source-layer']).toBe('place_labels');
    expect(JSON.stringify(of)).toContain('tiles.openfreemap.org');
    expect(JSON.stringify(of)).not.toContain('versatiles');
    expect(JSON.stringify(vt)).toContain('tiles.versatiles.org');
    expect(JSON.stringify(vt)).not.toContain('openfreemap');
    // Nombres en español en ambos esquemas, cada uno con su campo.
    expect(JSON.stringify(of)).toContain('name:es');
    expect(JSON.stringify(vt)).toContain('name_es');
    // Glifos de cada proveedor, con nombres de fuente que existen allí.
    expect(of.glyphs).toContain('tiles.openfreemap.org');
    expect(vt.glyphs).toContain('tiles.versatiles.org');
    expect(JSON.stringify(vt)).toContain('noto_sans_regular');
    expect(JSON.stringify(vt)).not.toContain('Noto Sans');
  });

  it('el mapa plano también funciona con la alternativa', () => {
    const vt = construirEstiloPlano('versatiles');
    expect(JSON.stringify(vt)).toContain('tiles.versatiles.org');
    const of = construirEstiloPlano();
    expect(JSON.stringify(of)).toContain('tiles.openfreemap.org');
  });
});

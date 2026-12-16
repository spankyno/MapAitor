import { describe, expect, it } from 'vitest';
import {
  CLAVE_AUTOGUARDADO, IDS_ESTILO_ENLACE, IDS_TAMANO_ENLACE, autoguardar,
  codificarParaUrl, decodificarDeUrl, enlaceCompartido, estadoPorDefecto,
  formatearCoordenadas,
  recuperarAutoguardado, sanearEstado,
} from '../src/estado';
import { ESTILOS } from '../src/estilos';
import { TAMANOS } from '../src/exportar';
import { coordenadasValidas } from '../src/fotos';

describe('estilos', () => {
  it('hay 28 estilos con id único', () => {
    expect(ESTILOS).toHaveLength(28);
    expect(new Set(ESTILOS.map((e) => e.id)).size).toBe(28);
  });
  it('incluye la tanda extra aprobada', () => {
    const ids = ESTILOS.map((e) => e.id);
    for (const id of ['azulejo', 'camino', 'plano-metro', 'topografico', 'vidriera', 'bordado', 'manga', 'neon']) {
      expect(ids).toContain(id);
    }
  });
});

describe('tamaño por defecto', () => {
  it('es A4 apaisado (297 × 210 mm)', () => {
    const estado = estadoPorDefecto();
    expect(estado.salida.tamanoId).toBe('a4-apaisado');
    expect(estado.salida.anchoMm).toBe(297);
    expect(estado.salida.altoMm).toBe(210);
  });

  it('migra el antiguo a4-horizontal de enlaces y autoguardados', () => {
    const estado = sanearEstado({ salida: { tamanoId: 'a4-horizontal' } });
    expect(estado.salida.tamanoId).toBe('a4-apaisado');
  });

  it('el enlace compartido conserva el A4 apaisado', () => {
    const recuperado = decodificarDeUrl(codificarParaUrl(estadoPorDefecto()));
    expect(recuperado!.salida.tamanoId).toBe('a4-apaisado');
  });
});

describe('enlace compartido', () => {
  it('ida y vuelta conserva el diseño sin capas ni fotos', () => {
    const estado = estadoPorDefecto();
    estado.lugar = 'Santiago de Compostela';
    estado.estiloId = 'azulejo';
    estado.salida.titulo = 'CAMINO';
    estado.notas = [{ id: 'n1', texto: 'Aquí dormimos', lng: -8.54, lat: 42.88, tamano: 22, color: '#333333' }];
    estado.capas = [{
      id: 'c1', nombre: 'Ruta', visible: true, color: '#d43d2a', grosor: 3, opacidad: 1,
      lineas: [[[-3.68, 42.34], [-3.67, 42.35]]], puntos: [],
    }];
    estado.fotos = [{
      id: 'f1', nombre: 'foto', lng: -3.68, lat: 42.34,
      miniatura: 'data:image/jpeg;base64,AAAA', visible: true,
    }];
    const recuperado = decodificarDeUrl(codificarParaUrl(estado));
    expect(recuperado).not.toBeNull();
    expect(recuperado!.lugar).toBe('Santiago de Compostela');
    expect(recuperado!.estiloId).toBe('azulejo');
    expect(recuperado!.salida.titulo).toBe('CAMINO');
    expect(recuperado!.notas).toHaveLength(1);
    expect(recuperado!.capas).toHaveLength(0);
    expect(recuperado!.fotos).toHaveLength(0);
  });

  it('un código corrupto devuelve null, no explota', () => {
    expect(decodificarDeUrl('esto-no-es-valido!!!')).toBeNull();
    expect(decodificarDeUrl('')).toBeNull();
  });
});

describe('saneado de estado', () => {
  it('descarta valores absurdos y conserva los buenos', () => {
    const estado = sanearEstado({
      zoom: 999,
      rotacion: -90,
      densidad: 'inventada',
      paletaPersonalizada: { agua: 'rojo', fondo: '#aabbcc' },
      salida: { formato: 'tiff', dpi: 99999, titulo: 'Hola' },
      capas: [{ id: 'x' }, 'basura'],
      fotos: [{ id: 'f', lng: 0, lat: 0, miniatura: 'https://ejemplo.com/x.jpg' }],
    });
    expect(estado.zoom).toBe(19);
    expect(estado.rotacion).toBe(270);
    expect(estado.densidad).toBe('normal');
    expect(estado.paletaPersonalizada).toEqual({ fondo: '#aabbcc' });
    expect(estado.salida.formato).toBe('png');
    expect(estado.salida.dpi).toBe(600);
    expect(estado.salida.titulo).toBe('Hola');
    expect(estado.capas).toHaveLength(0);
    expect(estado.fotos).toHaveLength(0);
  });
});

describe('autoguardado', () => {
  const almacenFalso = (cuota: number) => {
    const datos = new Map<string, string>();
    return {
      getItem: (k: string) => datos.get(k) ?? null,
      setItem: (k: string, v: string) => {
        if (v.length > cuota) throw new Error('QuotaExceededError');
        datos.set(k, v);
      },
      removeItem: (k: string) => { datos.delete(k); },
      clear: () => datos.clear(),
      key: () => null,
      length: 0,
    } as Storage;
  };

  it('guarda y recupera el diseño', () => {
    const almacen = almacenFalso(10_000_000);
    const estado = estadoPorDefecto();
    estado.lugar = 'Bilbao';
    expect(autoguardar(estado, almacen)).toEqual({ ok: true, sinFotos: false });
    expect(recuperarAutoguardado(almacen)!.lugar).toBe('Bilbao');
  });

  it('si no cabe con fotos, guarda sin fotos y avisa', () => {
    const almacen = almacenFalso(4000);
    const estado = estadoPorDefecto();
    estado.fotos = [{
      id: 'f1', nombre: 'grande', lng: -3.68, lat: 42.34,
      miniatura: `data:image/jpeg;base64,${'A'.repeat(20000)}`, visible: true,
    }];
    const resultado = autoguardar(estado, almacen);
    expect(resultado.ok).toBe(true);
    expect(resultado.sinFotos).toBe(true);
    expect(recuperarAutoguardado(almacen)!.fotos).toHaveLength(0);
  });
});

describe('coordenadas de fotos', () => {
  it('acepta coordenadas reales y rechaza las imposibles', () => {
    expect(coordenadasValidas(42.3448, -3.6812)).toEqual({ lat: 42.3448, lng: -3.6812 });
    expect(coordenadasValidas(0, 0)).toBeNull();
    expect(coordenadasValidas(999, 0)).toBeNull();
    expect(coordenadasValidas(undefined, -3.68)).toBeNull();
    expect(coordenadasValidas('42.34', '-3.68')).toEqual({ lat: 42.34, lng: -3.68 });
  });

  it('formatea coordenadas con hemisferios en español', () => {
    expect(formatearCoordenadas(-3.6812, 42.3448)).toBe('42.3448° N, 3.6812° O');
    expect(formatearCoordenadas(2.1734, -41.3851)).toBe('41.3851° S, 2.1734° E');
  });
});

describe('enlace corto para QR escaneable', () => {
  it('el diseño por defecto produce un enlace muy corto', () => {
    const enlace = enlaceCompartido(estadoPorDefecto(), 'https://mapaitor.pages.dev/');
    // Antes viajaba el estado completo (~600 caracteres de código).
    expect(enlace.length).toBeLessThan(120);
  });

  it('un diseño típico sigue siendo corto y se restaura entero', () => {
    const estado = estadoPorDefecto();
    estado.centro = [-5.66388, 40.96882];
    estado.zoom = 12.5;
    estado.lugar = 'Salamanca';
    estado.estiloId = 'azulejo';
    estado.salida.titulo = 'SALAMANCA';
    estado.notas = [{ id: 'n1', texto: 'Aquí dormimos', lng: -5.66, lat: 40.97, tamano: 22, color: '#33302a' }];
    const enlace = enlaceCompartido(estado, 'https://mapaitor.pages.dev/');
    // Formato binario v2: 86 caracteres medidos (antes 265 con JSON).
    expect(enlace.length).toBeLessThan(110);
    const recuperado = decodificarDeUrl(enlace.split('#d=')[1]);
    expect(recuperado!.lugar).toBe('Salamanca');
    expect(recuperado!.estiloId).toBe('azulejo');
    expect(recuperado!.salida.tamanoId).toBe('a4-apaisado');
    expect(recuperado!.notas).toHaveLength(1);
    expect(recuperado!.notas[0].texto).toBe('Aquí dormimos');
    expect(recuperado!.notas[0].tamano).toBe(22);
    expect(recuperado!.notas[0].id).toBeTruthy();
  });

  it('las listas de índices del enlace coinciden con estilos y tamaños', () => {
    expect([...IDS_ESTILO_ENLACE]).toEqual(ESTILOS.map((e) => e.id));
    expect([...IDS_TAMANO_ENLACE]).toEqual(TAMANOS.map((t) => t.id));
  });

  it('un diseño cargado sigue corto y conserva lo esencial', () => {
    const estado = estadoPorDefecto();
    estado.centro = [-8.54485, 42.88052];
    estado.zoom = 14.37;
    estado.rotacion = 23.4;
    estado.lugar = 'Santiago de Compostela';
    estado.estiloId = 'camino';
    estado.aspereza = 2.1;
    estado.densidad = 'muchas';
    estado.ocultar = { edificios: true, callesMenores: false, etiquetas: false, pois: true };
    estado.paletaPersonalizada = { agua: '#2e6da8', callePrincipal: '#96682e' };
    estado.notas = [
      { id: 'n1', texto: 'Aquí dormimos', lng: -8.54, lat: 42.88, tamano: 26, color: '#b84a2b' },
      { id: 'n2', texto: 'Catedral', lng: -8.544, lat: 42.881, tamano: 22, color: '#33302a' },
    ];
    estado.salida.titulo = 'CAMINO DE SANTIAGO';
    estado.salida.subtitulo = 'Verano 2026';
    estado.salida.mostrarQr = true;
    estado.salida.tamanoId = 'a3-horizontal';
    estado.salida.tamanoConfirmado = true;
    estado.salida.formato = 'pdf';
    const enlace = enlaceCompartido(estado, 'https://mapaitor.pages.dev/');
    // 187 caracteres medidos (antes 757 con JSON): QR versión 10 en vez de 22.
    expect(enlace.length).toBeLessThan(220);
    const r = decodificarDeUrl(enlace.split('#d=')[1])!;
    expect(r.centro[0]).toBeCloseTo(-8.54485, 5);
    expect(r.centro[1]).toBeCloseTo(42.88052, 5);
    expect(r.zoom).toBeCloseTo(14.37, 1);
    expect(r.rotacion).toBeCloseTo(23.4, 0);
    expect(r.estiloId).toBe('camino');
    expect(r.paletaPersonalizada).toEqual({ agua: '#2e6da8', callePrincipal: '#96682e' });
    expect(r.notas.map((n) => n.texto)).toEqual(['Aquí dormimos', 'Catedral']);
    expect(r.notas[0].tamano).toBe(26);
    expect(r.notas[0].color).toBe('#b84a2b');
    expect(r.salida.titulo).toBe('CAMINO DE SANTIAGO');
    expect(r.salida.subtitulo).toBe('Verano 2026');
    expect(r.salida.mostrarQr).toBe(true);
    expect(r.salida.tamanoId).toBe('a3-horizontal');
    expect(r.salida.formato).toBe('pdf');
  });

  it('los enlaces antiguos de solo diferencias siguen abriéndose', () => {
    const json = JSON.stringify({
      centro: [-5.66388, 40.96882], zoom: 12.5, lugar: 'Salamanca',
      estiloId: 'azulejo', salida: { titulo: 'SALAMANCA' },
    });
    const codigo = btoa(String.fromCharCode(...new TextEncoder().encode(json)))
      .replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
    const r = decodificarDeUrl(codigo)!;
    expect(r.lugar).toBe('Salamanca');
    expect(r.estiloId).toBe('azulejo');
    expect(r.salida.titulo).toBe('SALAMANCA');
  });

  it('los enlaces antiguos con el estado completo siguen abriéndose', () => {
    const antiguo = estadoPorDefecto();
    antiguo.lugar = 'Bilbao';
    antiguo.salida.tamanoId = 'a4-vertical';
    const json = JSON.stringify(antiguo);
    const codigo = btoa(String.fromCharCode(...new TextEncoder().encode(json)))
      .replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
    const recuperado = decodificarDeUrl(codigo);
    expect(recuperado!.lugar).toBe('Bilbao');
    expect(recuperado!.salida.tamanoId).toBe('a4-vertical');
  });
});

describe('migración del autoguardado vertical antiguo', () => {
  const almacenCon = (valor: unknown) => ({
    getItem: (k: string) => (k === CLAVE_AUTOGUARDADO ? JSON.stringify(valor) : null),
    setItem: () => undefined,
    removeItem: () => undefined,
    clear: () => undefined,
    key: () => null,
    length: 0,
  }) as Storage;

  it('un A4 vertical no elegido se migra a apaisado', () => {
    const recuperado = recuperarAutoguardado(
      almacenCon({ salida: { tamanoId: 'a4-vertical' } }));
    expect(recuperado!.salida.tamanoId).toBe('a4-apaisado');
  });

  it('un A4 vertical elegido expresamente se respeta', () => {
    const recuperado = recuperarAutoguardado(
      almacenCon({ salida: { tamanoId: 'a4-vertical', tamanoConfirmado: true } }));
    expect(recuperado!.salida.tamanoId).toBe('a4-vertical');
  });
});

import { describe, expect, it } from 'vitest';
import { cajaNota, puntoEnCaja } from '../src/adornos';
import { parsearGpx } from '../src/capas';

// Regresión 16-12-2026: la ruta GPX no cuadraba con el mapa y no se
// redibujaba al hacer zoom porque el lienzo de adornos se mostraba a su
// tamaño en píxeles de dispositivo (sin tamaño CSS), desplazado en
// pantallas con escala distinta de 100 %. El arreglo fija el tamaño CSS
// al del contenedor; aquí se protege la geometría de agarre de notas y
// el orden de coordenadas que alimenta la proyección.

describe('agarre de notas', () => {
  it('la caja de agarre es amplia, con mínimos generosos', () => {
    const caja = cajaNota({ x: 200, y: 150 }, 40, 22);
    expect(caja.ancho).toBeGreaterThanOrEqual(84);
    expect(caja.alto).toBeGreaterThanOrEqual(52);
    // Centrada en la coordenada de la nota.
    expect(caja.x + caja.ancho / 2).toBe(200);
    expect(caja.y + caja.alto / 2).toBe(150);
  });

  it('se puede coger la nota desde el borde, lejos del texto', () => {
    const caja = cajaNota({ x: 200, y: 150 }, 60, 22);
    expect(puntoEnCaja(caja, 200 - caja.ancho / 2 + 2, 150)).toBe(true);
    expect(puntoEnCaja(caja, 200, 150 - caja.alto / 2 + 2)).toBe(true);
    expect(puntoEnCaja(caja, 200 + caja.ancho / 2 + 30, 150)).toBe(false);
  });

  it('notas con texto largo amplían la caja con margen', () => {
    const caja = cajaNota({ x: 0, y: 0 }, 220, 30);
    expect(caja.ancho).toBe(264);
    expect(caja.alto).toBe(66);
  });
});

describe('coordenadas GPX para la proyección', () => {
  it('parsea lat/lon en orden [lng, lat] sin invertir', () => {
    const gpx = `<?xml version="1.0"?>
      <gpx><trk><trkseg>
        <trkpt lat="42.3448" lon="-3.6812"></trkpt>
        <trkpt lat="42.3500" lon="-3.6700"></trkpt>
      </trkseg></trk></gpx>`;
    const { lineas } = parsearGpx(gpx);
    expect(lineas[0][0]).toEqual([-3.6812, 42.3448]);
    expect(lineas[0][1]).toEqual([-3.67, 42.35]);
  });
});

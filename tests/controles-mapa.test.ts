import { describe, expect, it } from 'vitest';
import {
  deltaZoomRueda, desplazamientoPan, superaUmbralArrastre,
} from '../src/controles-mapa';

// Regresión 16-12-2026: en producción no se podía hacer pan ni zoom con
// la rueda; los handlers nativos de MapLibre no recibían el puntero.
// Ahora el control es propio sobre #mapa-zona y este cálculo queda fijo.

describe('pan propio: el contenido sigue al cursor', () => {
  it('arrastrar a la derecha mueve el contenido a la derecha (centro al oeste)', () => {
    // panBy con offset positivo lleva el centro al este; por eso el
    // offset debe ser el contrario del movimiento del cursor.
    expect(desplazamientoPan(120, 0)).toEqual([-120, 0]);
  });

  it('arrastrar hacia abajo mueve el contenido hacia abajo (centro al norte)', () => {
    expect(desplazamientoPan(0, 80)).toEqual([0, -80]);
  });

  it('arrastrar a la izquierda y arriba invierte ambos signos', () => {
    expect(desplazamientoPan(-50, -30)).toEqual([50, 30]);
  });

  it('un clic sin recorrido no cuenta como arrastre', () => {
    expect(superaUmbralArrastre(0, 0)).toBe(false);
    expect(superaUmbralArrastre(1, 1)).toBe(false);
    expect(superaUmbralArrastre(3, 0)).toBe(true);
    expect(superaUmbralArrastre(40, -25)).toBe(true);
  });
});

describe('zoom con rueda propio', () => {
  it('rueda hacia arriba acerca y hacia abajo aleja', () => {
    expect(deltaZoomRueda(-100, 0)).toBeCloseTo(0.3);
    expect(deltaZoomRueda(100, 0)).toBeCloseTo(-0.3);
  });

  it('normaliza deltaMode líneas y páginas', () => {
    // 3 líneas ≈ 48 px.
    expect(deltaZoomRueda(-3, 1)).toBeCloseTo(deltaZoomRueda(-48, 0));
    // Una página entera se limita a un nivel.
    expect(deltaZoomRueda(-1, 2)).toBe(1);
    expect(deltaZoomRueda(1, 2)).toBe(-1);
  });

  it('limita el salto por evento y el trackpad da pasos pequeños', () => {
    expect(deltaZoomRueda(-5000, 0)).toBe(1);
    expect(deltaZoomRueda(5000, 0)).toBe(-1);
    expect(deltaZoomRueda(-4, 0)).toBeCloseTo(0.012);
    expect(deltaZoomRueda(0, 0)).toBe(0);
  });
});

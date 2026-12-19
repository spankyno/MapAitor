import { describe, expect, it } from 'vitest';
import { TAMANOS, rectanguloCredito, rectanguloQrCajetin } from '../src/exportar';
import type { Rectangulo } from '../src/exportar';

function seSolapan(a: Rectangulo, b: Rectangulo): boolean {
  return a.x < b.x + b.ancho && b.x < a.x + a.ancho &&
    a.y < b.y + b.alto && b.y < a.y + a.alto;
}

// Ancho aproximado del texto a ese tamaño (system-ui, ~0,52 em por carácter).
function creditoPara(ancho: number, limiteInferior: number): Rectangulo {
  const tamano = Math.max(13, Math.round(ancho * 0.009));
  return rectanguloCredito(ancho, limiteInferior, tamano * 0.52 * 28, tamano);
}

describe('crédito OSM en la exportación', () => {
  it('con cajetín inferior y QR, el crédito queda sobre el mapa y no toca el QR', () => {
    for (const t of TAMANOS.filter((p) => p.anchoPx > 0)) {
      const altoCajetin = Math.round(t.altoPx * 0.15);
      const altoMapa = t.altoPx - altoCajetin;
      const qr = rectanguloQrCajetin(t.anchoPx, altoMapa, altoCajetin);
      const credito = creditoPara(t.anchoPx, altoMapa);
      expect(seSolapan(credito, qr), t.id).toBe(false);
      // Entero dentro del lienzo y por encima del cajetín.
      expect(credito.x, t.id).toBeGreaterThanOrEqual(0);
      expect(credito.y, t.id).toBeGreaterThanOrEqual(0);
      expect(credito.x + credito.ancho, t.id).toBeLessThanOrEqual(t.anchoPx);
      expect(credito.y + credito.alto, t.id).toBeLessThanOrEqual(altoMapa);
    }
  });

  it('con cajetín superior y QR, el crédito va al pie del mapa sin tocar el QR', () => {
    for (const t of TAMANOS.filter((p) => p.anchoPx > 0)) {
      const altoCajetin = Math.round(t.altoPx * 0.15);
      const qr = rectanguloQrCajetin(t.anchoPx, 0, altoCajetin);
      const credito = creditoPara(t.anchoPx, t.altoPx);
      expect(seSolapan(credito, qr), t.id).toBe(false);
      expect(credito.y + credito.alto, t.id).toBeLessThanOrEqual(t.altoPx);
      expect(credito.y, t.id).toBeGreaterThan(altoCajetin);
    }
  });

  it('solo mapa y cajetín sin QR: crédito en la esquina inferior, dentro del lienzo', () => {
    const credito = creditoPara(3508, 2480);
    expect(credito.x + credito.ancho).toBeLessThanOrEqual(3508);
    expect(credito.y + credito.alto).toBeLessThanOrEqual(2480);
    expect(credito.y).toBeGreaterThan(2480 * 0.9);
  });

  it('en un lienzo estrecho la caja del crédito sigue dentro', () => {
    const credito = rectanguloCredito(400, 600, 380, 13);
    expect(credito.x).toBeGreaterThanOrEqual(0);
    expect(credito.x + credito.ancho).toBeLessThanOrEqual(400);
    expect(credito.y + credito.alto).toBeLessThanOrEqual(600);
  });
});

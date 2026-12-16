import { describe, expect, it } from 'vitest';
import { OPCIONES_QR, generarQrSvgDataUrl } from '../src/qr';

describe('QR para cámara de móvil', () => {
  it('negro puro sobre blanco, margen de silencio y corrección M', () => {
    expect(OPCIONES_QR.color).toEqual({ dark: '#000000', light: '#ffffff' });
    expect(OPCIONES_QR.margin).toBeGreaterThanOrEqual(4);
    expect(OPCIONES_QR.errorCorrectionLevel).toBe('M');
  });

  it('en pantalla se genera como SVG nítido', async () => {
    const url = await generarQrSvgDataUrl('https://mapaitor.pages.dev/#d=2AA');
    expect(url.startsWith('data:image/svg+xml')).toBe(true);
    expect(decodeURIComponent(url)).toContain('<svg');
  });
});

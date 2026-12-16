// Generación del QR del enlace compartido, optimizada para que la
// cámara de un móvil lo lea de la pantalla o del póster impreso:
// negro puro sobre blanco puro, margen de silencio de 4 módulos y
// corrección de errores M. Con el enlace corto v2 el QR típico es de
// versión 6 (41 módulos); M da robustez sin densificar como Q/H, y
// bajar a L solo ahorraría una versión perdiendo tolerancia a
// reflejos y desenfoque, así que M es el equilibrio.

export const OPCIONES_QR = {
  margin: 4,
  errorCorrectionLevel: 'M',
  color: { dark: '#000000', light: '#ffffff' },
} as const;

/**
 * QR como SVG en data URL para pantalla: vectorial, así el navegador
 * lo rasteriza nítido al tamaño exacto de visualización sin el
 * suavizado grisáceo de escalar un PNG.
 */
export async function generarQrSvgDataUrl(enlace: string): Promise<string> {
  const { default: QRCode } = await import('qrcode');
  const svg = await QRCode.toString(enlace, { ...OPCIONES_QR, type: 'svg' });
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

/** QR como PNG grande para la exportación del póster. */
export async function generarQrPngDataUrl(enlace: string, anchoPx = 960): Promise<string> {
  const { default: QRCode } = await import('qrcode');
  return QRCode.toDataURL(enlace, { ...OPCIONES_QR, width: anchoPx });
}

// Pines de fotos georreferenciadas: se lee el GPS del EXIF y se genera
// la miniatura en el propio navegador. La foto no se sube a ningún
// servidor y no se calcula nada con ella.

import type { FotoPin } from './estado';
import { nuevoId } from './estado';

export class FotoSinGps extends Error {}
export class FotoNoDecodificable extends Error {}

export function coordenadasValidas(lat: unknown, lng: unknown): { lat: number; lng: number } | null {
  const la = Number(lat);
  const ln = Number(lng);
  if (!Number.isFinite(la) || !Number.isFinite(ln)) return null;
  if (la < -90 || la > 90 || ln < -180 || ln > 180) return null;
  if (la === 0 && ln === 0) return null;
  return { lat: la, lng: ln };
}

async function miniaturaDe(archivo: File, ladoMaximo = 360): Promise<string> {
  let bitmap: ImageBitmap | null = null;
  try {
    bitmap = await createImageBitmap(archivo);
  } catch {
    bitmap = null;
  }
  if (!bitmap) {
    // Segundo intento con <img> (Safari decodifica HEIC de forma nativa).
    bitmap = await new Promise<ImageBitmap | null>((resolver) => {
      const url = URL.createObjectURL(archivo);
      const img = new Image();
      img.onload = async () => {
        try {
          resolver(await createImageBitmap(img));
        } catch {
          resolver(null);
        } finally {
          URL.revokeObjectURL(url);
        }
      };
      img.onerror = () => {
        URL.revokeObjectURL(url);
        resolver(null);
      };
      img.src = url;
    });
  }
  if (!bitmap) {
    const esHeic = /heic|heif/i.test(archivo.type) || /\.(heic|heif)$/i.test(archivo.name);
    throw new FotoNoDecodificable(
      esHeic
        ? `«${archivo.name}» es HEIC y este navegador no sabe decodificarlo. ` +
          'Convierte la foto a JPEG (en el móvil: compartir o exportar como JPEG) y vuelve a añadirla.'
        : `No se ha podido leer la imagen «${archivo.name}».`,
    );
  }
  const escala = Math.min(1, ladoMaximo / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(bitmap.width * escala));
  canvas.height = Math.max(1, Math.round(bitmap.height * escala));
  const ctx = canvas.getContext('2d')!;
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  return canvas.toDataURL('image/jpeg', 0.82);
}

export async function leerFoto(archivo: File): Promise<FotoPin> {
  let gps: { latitude?: number; longitude?: number } | undefined;
  try {
    const { default: exifr } = await import('exifr');
    gps = await exifr.gps(archivo);
  } catch {
    gps = undefined;
  }
  const coords = coordenadasValidas(gps?.latitude, gps?.longitude);
  if (!coords) {
    throw new FotoSinGps(
      `«${archivo.name}» no lleva posición GPS en sus metadatos, así que no se puede colocar en el mapa.`,
    );
  }
  const miniatura = await miniaturaDe(archivo);
  return {
    id: nuevoId('foto'),
    nombre: archivo.name.replace(/\.[^.]+$/, ''),
    lng: coords.lng,
    lat: coords.lat,
    miniatura,
    visible: true,
  };
}

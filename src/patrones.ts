// Patrones de relleno dibujados a mano, generados en canvas con semilla
// fija: el mismo patrón siempre sale igual y no «baila» al mover el mapa.

import type { TipoPatron } from './estilos';

export function idPatron(tipo: TipoPatron, color: string): string {
  return `pat-${tipo}-${color.replace('#', '')}`;
}

export function parsearIdPatron(id: string): { tipo: TipoPatron; color: string } | null {
  const m = /^pat-([a-z-]+)-([0-9a-fA-F]{6})$/.exec(id);
  if (!m) return null;
  return { tipo: m[1] as TipoPatron, color: `#${m[2]}` };
}

// Generador pseudoaleatorio determinista (mulberry32).
function azar(semilla: number): () => number {
  let a = semilla >>> 0;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function semillaDe(texto: string): number {
  let h = 2166136261;
  for (let i = 0; i < texto.length; i++) {
    h ^= texto.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

const TAMANO = 48;

/** Devuelve la imagen del patrón lista para map.addImage(). */
export function generarPatron(
  tipo: TipoPatron,
  color: string,
): { width: number; height: number; data: Uint8Array } {
  const canvas = document.createElement('canvas');
  canvas.width = TAMANO;
  canvas.height = TAMANO;
  const ctx = canvas.getContext('2d')!;
  const rnd = azar(semillaDe(`${tipo}-${color}`));
  const temblor = () => (rnd() - 0.5) * 2.4;

  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = 1.4;
  ctx.lineCap = 'round';

  const linea = (x1: number, y1: number, x2: number, y2: number) => {
    ctx.beginPath();
    ctx.moveTo(x1 + temblor(), y1 + temblor());
    ctx.lineTo((x1 + x2) / 2 + temblor(), (y1 + y2) / 2 + temblor());
    ctx.lineTo(x2 + temblor(), y2 + temblor());
    ctx.stroke();
  };

  switch (tipo) {
    case 'rayado':
      for (let i = -TAMANO; i < TAMANO * 2; i += 9) linea(i, TAMANO, i + TAMANO, 0);
      break;
    case 'rayado-cruzado':
      for (let i = -TAMANO; i < TAMANO * 2; i += 10) {
        linea(i, TAMANO, i + TAMANO, 0);
        linea(i, 0, i + TAMANO, TAMANO);
      }
      break;
    case 'puntos':
      for (let y = 6; y < TAMANO; y += 12) {
        for (let x = 6; x < TAMANO; x += 12) {
          ctx.beginPath();
          ctx.arc(x + temblor(), y + temblor(), 1.8, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      break;
    case 'punteado':
      for (let i = 0; i < 90; i++) {
        ctx.beginPath();
        ctx.arc(rnd() * TAMANO, rnd() * TAMANO, 0.9, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    case 'ondas':
      for (let y = 8; y < TAMANO + 8; y += 14) {
        ctx.beginPath();
        for (let x = 0; x <= TAMANO; x += 4) {
          const yy = y + Math.sin((x / TAMANO) * Math.PI * 2) * 3 + temblor() * 0.4;
          if (x === 0) ctx.moveTo(x, yy); else ctx.lineTo(x, yy);
        }
        ctx.stroke();
      }
      break;
    case 'ladrillo':
      for (let y = 0; y <= TAMANO; y += 12) linea(0, y, TAMANO, y);
      for (let fila = 0; fila < 4; fila++) {
        const desplazamiento = fila % 2 === 0 ? 0 : 12;
        for (let x = desplazamiento; x <= TAMANO; x += 24) {
          linea(x, fila * 12, x, fila * 12 + 12);
        }
      }
      break;
    case 'zigzag':
      for (let y = 8; y < TAMANO + 8; y += 14) {
        ctx.beginPath();
        for (let x = 0; x <= TAMANO; x += 8) {
          const yy = y + ((x / 8) % 2 === 0 ? -3.5 : 3.5) + temblor() * 0.4;
          if (x === 0) ctx.moveTo(x, yy); else ctx.lineTo(x, yy);
        }
        ctx.stroke();
      }
      break;
    case 'azulejo': {
      // Rombo y puntos, como un azulejo clásico.
      ctx.beginPath();
      ctx.moveTo(TAMANO / 2, 4);
      ctx.lineTo(TAMANO - 4, TAMANO / 2);
      ctx.lineTo(TAMANO / 2, TAMANO - 4);
      ctx.lineTo(4, TAMANO / 2);
      ctx.closePath();
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(TAMANO / 2, TAMANO / 2, 4, 0, Math.PI * 2);
      ctx.stroke();
      for (const [x, y] of [[4, 4], [TAMANO - 4, 4], [4, TAMANO - 4], [TAMANO - 4, TAMANO - 4]]) {
        ctx.beginPath();
        ctx.arc(x, y, 2.2, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }
    case 'trama':
      for (let y = 4; y < TAMANO; y += 8) {
        for (let x = 4; x < TAMANO; x += 8) {
          ctx.beginPath();
          ctx.arc(x, y, 1.5, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      break;
    default:
      break;
  }

  const datos = ctx.getImageData(0, 0, TAMANO, TAMANO);
  return { width: TAMANO, height: TAMANO, data: new Uint8Array(datos.data) };
}

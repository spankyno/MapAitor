// Dibujo de capas, pines de fotos y notas sobre el mapa.
// El mismo código pinta la vista previa y la exportación, para que
// lo descargado sea fiel a lo que se ve.

import rough from 'roughjs';
import type { Estado } from './estado';
import { FUENTES_CSS, type Estilo } from './estilos';

export type Proyector = (lng: number, lat: number) => { x: number; y: number };

const cacheImagenes = new Map<string, HTMLImageElement>();

export function imagenDeMiniatura(dataUrl: string, alCargar: () => void): HTMLImageElement | null {
  let img = cacheImagenes.get(dataUrl);
  if (!img) {
    img = new Image();
    img.onload = alCargar;
    img.src = dataUrl;
    cacheImagenes.set(dataUrl, img);
  }
  return img.complete && img.naturalWidth > 0 ? img : null;
}

export interface OpcionesDibujo {
  /** Factor de escala respecto a la pantalla (1 en vista previa). */
  escala: number;
  estilo: Estilo;
  alCargarFoto: () => void;
  /** Nota bajo el ratón o arrastrada: se dibuja su asa de agarre. */
  notaResaltadaId?: string | null;
}

export interface CajaNota { x: number; y: number; ancho: number; alto: number }

/**
 * Caja de agarre de una nota: mucho más amplia que el texto visible
 * (margen generoso y tamaño mínimo), para cogerla sin puntería fina.
 * El centro de la caja es la coordenada de la nota.
 */
export function cajaNota(
  centro: { x: number; y: number },
  anchoTexto: number,
  tamano: number,
): CajaNota {
  const ancho = Math.max(anchoTexto + 44, 84);
  const alto = Math.max(tamano + 36, 52);
  return { x: centro.x - ancho / 2, y: centro.y - alto / 2, ancho, alto };
}

export function puntoEnCaja(caja: CajaNota, x: number, y: number): boolean {
  return x >= caja.x && x <= caja.x + caja.ancho && y >= caja.y && y <= caja.y + caja.alto;
}

export function dibujarAdornos(
  ctx: CanvasRenderingContext2D,
  estado: Estado,
  proyectar: Proyector,
  opciones: OpcionesDibujo,
): void {
  const { escala, estilo } = opciones;
  const rc = rough.canvas(ctx.canvas);

  // Capas de rutas y puntos, en el orden de la lista (la última, encima).
  for (const capa of estado.capas) {
    if (!capa.visible) continue;
    ctx.save();
    ctx.globalAlpha = capa.opacidad;
    for (const linea of capa.lineas) {
      const puntos: [number, number][] = [];
      let ultimo: { x: number; y: number } | null = null;
      for (const [lng, lat] of linea) {
        const p = proyectar(lng, lat);
        if (!ultimo || Math.hypot(p.x - ultimo.x, p.y - ultimo.y) > 2 * escala) {
          puntos.push([p.x, p.y]);
          ultimo = p;
        }
      }
      if (puntos.length < 2) continue;
      if (estado.aspereza > 0.05) {
        rc.linearPath(puntos, {
          stroke: capa.color,
          strokeWidth: capa.grosor * escala,
          roughness: estado.aspereza,
          bowing: estado.aspereza * 0.6,
          seed: 42,
        });
      } else {
        ctx.strokeStyle = capa.color;
        ctx.lineWidth = capa.grosor * escala;
        ctx.lineJoin = 'round';
        ctx.lineCap = 'round';
        ctx.beginPath();
        puntos.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
        ctx.stroke();
      }
    }
    // Waypoints como pines simples con nombre.
    for (const punto of capa.puntos) {
      const p = proyectar(punto.lng, punto.lat);
      const r = 6 * escala;
      ctx.fillStyle = capa.color;
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2 * escala;
      ctx.beginPath();
      ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      if (punto.nombre) {
        ctx.font = `600 ${13 * escala}px ${FUENTES_CSS[estilo.fuente]}`;
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.lineWidth = 3.5 * escala;
        ctx.strokeStyle = estilo.paleta.fondo;
        ctx.strokeText(punto.nombre, p.x + r + 4 * escala, p.y);
        ctx.fillStyle = estilo.paleta.etiqueta;
        ctx.fillText(punto.nombre, p.x + r + 4 * escala, p.y);
      }
    }
    ctx.restore();
  }

  // Pines de fotos.
  const lado = estado.fotosTamano * escala;
  for (const foto of estado.fotos) {
    if (!foto.visible) continue;
    const img = imagenDeMiniatura(foto.miniatura, opciones.alCargarFoto);
    if (!img) continue;
    const p = proyectar(foto.lng, foto.lat);
    const x = p.x - lado / 2;
    const y = p.y - lado; // la miniatura se apoya sobre su coordenada
    ctx.save();
    if (estado.fotosMarco === 'circular') {
      ctx.beginPath();
      ctx.arc(p.x, y + lado / 2, lado / 2, 0, Math.PI * 2);
      ctx.clip();
      dibujarCubriendo(ctx, img, x, y, lado, lado);
      ctx.restore();
      ctx.save();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 3 * escala;
      ctx.beginPath();
      ctx.arc(p.x, y + lado / 2, lado / 2, 0, Math.PI * 2);
      ctx.stroke();
    } else if (estado.fotosMarco === 'polaroid') {
      const borde = lado * 0.07;
      const pie = lado * 0.2;
      ctx.shadowColor = 'rgba(0,0,0,0.3)';
      ctx.shadowBlur = 6 * escala;
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(x - borde, y - borde, lado + borde * 2, lado + borde + pie);
      ctx.shadowBlur = 0;
      dibujarCubriendo(ctx, img, x, y, lado, lado);
    } else {
      dibujarCubriendo(ctx, img, x, y, lado, lado);
    }
    // Punta del pin.
    ctx.fillStyle = '#d43d2a';
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.6 * escala;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 4.5 * escala, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  // Notas propias.
  for (const nota of estado.notas) {
    const p = proyectar(nota.lng, nota.lat);
    ctx.save();
    ctx.font = `${nota.tamano * escala}px ${FUENTES_CSS.manuscrita}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineWidth = 4 * escala;
    ctx.strokeStyle = estilo.paleta.fondo;
    ctx.strokeText(nota.texto, p.x, p.y);
    ctx.fillStyle = nota.color;
    ctx.fillText(nota.texto, p.x, p.y);
    if (estado.aspereza > 0.05) {
      const ancho = ctx.measureText(nota.texto).width;
      rc.line(p.x - ancho / 2, p.y + nota.tamano * 0.62 * escala,
              p.x + ancho / 2, p.y + nota.tamano * 0.62 * escala, {
        stroke: nota.color,
        strokeWidth: 1.6 * escala,
        roughness: estado.aspereza,
        seed: 7,
      });
    }
    ctx.restore();

    if (opciones.notaResaltadaId === nota.id) {
      const anchoTexto = ctx.measureText(nota.texto).width;
      const caja = cajaNota(p, anchoTexto, nota.tamano * escala);
      ctx.save();
      ctx.strokeStyle = '#b84a2b';
      ctx.lineWidth = 1.6 * escala;
      ctx.setLineDash([6 * escala, 5 * escala]);
      ctx.beginPath();
      ctx.roundRect(caja.x, caja.y, caja.ancho, caja.alto, 10 * escala);
      ctx.stroke();
      ctx.setLineDash([]);
      // Asa visible arriba en el centro, con puntos de agarre.
      const asaAncho = 34 * escala;
      const asaAlto = 16 * escala;
      const asaX = p.x - asaAncho / 2;
      const asaY = caja.y - asaAlto / 2;
      ctx.fillStyle = '#b84a2b';
      ctx.beginPath();
      ctx.roundRect(asaX, asaY, asaAncho, asaAlto, 8 * escala);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      for (const dx of [-9, 0, 9]) {
        ctx.beginPath();
        ctx.arc(p.x + dx * escala, caja.y, 2.1 * escala, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }
}

function dibujarCubriendo(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  x: number, y: number, ancho: number, alto: number,
): void {
  const escala = Math.max(ancho / img.naturalWidth, alto / img.naturalHeight);
  const w = img.naturalWidth * escala;
  const h = img.naturalHeight * escala;
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, ancho, alto);
  ctx.clip();
  ctx.drawImage(img, x + (ancho - w) / 2, y + (alto - h) / 2, w, h);
  ctx.restore();
}

// Los 28 estilos de MapAitor, definidos como datos.
// Añadir o retocar un estilo no requiere tocar el resto del código:
// cada definición es paleta + patrones + tipografía + filtro de miniatura.

import type { Paleta } from './estado';

export type TipoPatron =
  | 'ninguno' | 'rayado' | 'rayado-cruzado' | 'puntos' | 'ondas'
  | 'ladrillo' | 'zigzag' | 'punteado' | 'azulejo' | 'trama';

export type FamiliaFuente = 'serif' | 'sans' | 'mono' | 'manuscrita';

export interface Estilo {
  id: string;
  nombre: string;
  paleta: Paleta;
  patrones: { agua: TipoPatron; parque: TipoPatron; edificio: TipoPatron };
  fuente: FamiliaFuente;
  /** Filtro CSS para la miniatura generada desde el encuadre actual. */
  filtroMiniatura: string;
  /** Tinte que se mezcla en la miniatura para acercarla al estilo. */
  tinteMiniatura: string;
}

type P = [string, string, string, string, string, string, string, string];
// orden: fondo, agua, parque, bosque, edificio, calle, callePrincipal, etiqueta
const paleta = (p: P): Paleta => ({
  fondo: p[0], agua: p[1], parque: p[2], bosque: p[3],
  edificio: p[4], calle: p[5], callePrincipal: p[6], etiqueta: p[7],
});

const e = (
  id: string,
  nombre: string,
  p: P,
  patrones: Estilo['patrones'],
  fuente: FamiliaFuente,
  filtroMiniatura: string,
  tinteMiniatura: string,
): Estilo => ({ id, nombre, paleta: paleta(p), patrones, fuente, filtroMiniatura, tinteMiniatura });

export const ESTILOS: Estilo[] = [
  e('lapiz', 'Lápiz',
    ['#f4f1ea', '#cfd4d1', '#dfe3d8', '#c9cfc0', '#e3ded2', '#ffffff', '#b9b2a4', '#4a463e'],
    { agua: 'rayado', parque: 'punteado', edificio: 'ninguno' }, 'manuscrita',
    'grayscale(0.85) contrast(0.95) brightness(1.06)', 'rgba(244,241,234,0.25)'),
  e('tinta-china', 'Tinta china',
    ['#f7f3e8', '#b9c4c0', '#d8dcc8', '#aeb89e', '#e8e0cc', '#fdfaf0', '#3a3a36', '#22221e'],
    { agua: 'ondas', parque: 'punteado', edificio: 'ninguno' }, 'serif',
    'grayscale(0.7) sepia(0.25) contrast(1.1)', 'rgba(247,243,232,0.2)'),
  e('boligrafo-azul', 'Bolígrafo azul',
    ['#f2f5fb', '#c3d4ee', '#d7e4f5', '#b9cdea', '#e2eaf7', '#ffffff', '#2b4c9b', '#1d3568'],
    { agua: 'rayado', parque: 'rayado-cruzado', edificio: 'rayado' }, 'manuscrita',
    'grayscale(0.6) hue-rotate(180deg) saturate(1.4) brightness(1.05)', 'rgba(43,76,155,0.12)'),
  e('acuarela', 'Acuarela',
    ['#faf6ec', '#a8c8d8', '#bcd6a8', '#8fb573', '#ecd9b8', '#fffdf4', '#d9b380', '#5a4a36'],
    { agua: 'ninguno', parque: 'ninguno', edificio: 'ninguno' }, 'manuscrita',
    'saturate(1.25) brightness(1.05) contrast(0.95)', 'rgba(250,246,236,0.15)'),
  e('blueprint', 'Blueprint',
    ['#1d4e89', '#2a63a8', '#27598f', '#214f7d', '#2f6cb0', '#dcebfb', '#ffffff', '#eaf3ff'],
    { agua: 'rayado', parque: 'punteado', edificio: 'ninguno' }, 'mono',
    'invert(0.85) hue-rotate(180deg) saturate(1.6)', 'rgba(29,78,137,0.35)'),
  e('papel-vintage', 'Papel vintage',
    ['#efe3c8', '#b5c4b1', '#cdd2a4', '#a9b183', '#e2cfa3', '#f7edd4', '#b08d57', '#5e4b2a'],
    { agua: 'ondas', parque: 'punteado', edificio: 'ninguno' }, 'serif',
    'sepia(0.65) contrast(0.95) brightness(1.02)', 'rgba(239,227,200,0.25)'),
  e('mapa-tesoro', 'Mapa del tesoro',
    ['#e8d5a8', '#c9b078', '#d9c184', '#bfa05e', '#dfc491', '#f2e3ba', '#8a6a34', '#4f3a16'],
    { agua: 'ondas', parque: 'punteado', edificio: 'ninguno' }, 'serif',
    'sepia(0.9) contrast(1.05)', 'rgba(232,213,168,0.3)'),
  e('grabado', 'Grabado',
    ['#f3eee1', '#c8c2ae', '#d6d0ba', '#b3ab90', '#e0d8c2', '#faf6ea', '#4c4636', '#33301f'],
    { agua: 'rayado', parque: 'rayado-cruzado', edificio: 'rayado' }, 'serif',
    'grayscale(0.8) sepia(0.3) contrast(1.15)', 'rgba(243,238,225,0.2)'),
  e('linograbado', 'Linograbado',
    ['#f0e9d8', '#7d9b8a', '#9db08a', '#5f7d5e', '#d9c9a3', '#f7f1de', '#2e2a22', '#26231b'],
    { agua: 'rayado', parque: 'zigzag', edificio: 'ninguno' }, 'sans',
    'contrast(1.3) saturate(0.8) sepia(0.2)', 'rgba(240,233,216,0.2)'),
  e('risografia', 'Risografía',
    ['#f6efe3', '#7fb3c8', '#a8c686', '#6f9e6a', '#f2c14e', '#fdf8ec', '#e4572e', '#3b3b4f'],
    { agua: 'puntos', parque: 'puntos', edificio: 'punteado' }, 'sans',
    'saturate(1.6) contrast(1.1) hue-rotate(-8deg)', 'rgba(228,87,46,0.08)'),
  e('pop', 'Pop',
    ['#fff6e5', '#4ecdc4', '#95e06c', '#3fa34d', '#ffd93d', '#ffffff', '#ff6b6b', '#22223b'],
    { agua: 'puntos', parque: 'ninguno', edificio: 'ninguno' }, 'sans',
    'saturate(1.9) contrast(1.15)', 'rgba(255,217,61,0.1)'),
  e('bauhaus', 'Bauhaus',
    ['#f2ead8', '#3e6fb0', '#7aa95c', '#4d7c4d', '#e0b64f', '#faf4e2', '#c73e2e', '#26221c'],
    { agua: 'ninguno', parque: 'ninguno', edificio: 'ninguno' }, 'sans',
    'saturate(1.4) contrast(1.2) sepia(0.15)', 'rgba(242,234,216,0.2)'),
  e('art-deco', 'Art déco',
    ['#f4ead2', '#7fa8a0', '#b7c4a5', '#8a9a7b', '#e3cf9e', '#faf2dc', '#b08d3e', '#3d3423'],
    { agua: 'zigzag', parque: 'punteado', edificio: 'ladrillo' }, 'serif',
    'sepia(0.45) saturate(1.1) contrast(1.05)', 'rgba(244,234,210,0.25)'),
  e('mediterraneo', 'Mediterráneo',
    ['#fbf3e2', '#5ea8c4', '#a9c98b', '#6f9e5f', '#f0d9ae', '#fffaf0', '#e07840', '#4a3a28'],
    { agua: 'ondas', parque: 'ninguno', edificio: 'ninguno' }, 'sans',
    'saturate(1.35) brightness(1.06) hue-rotate(-5deg)', 'rgba(251,243,226,0.15)'),
  e('alpino', 'Alpino',
    ['#f4f1e6', '#9fc3d4', '#c2d4ae', '#7d9b6a', '#e6dcc4', '#fdfaf0', '#a9713f', '#4c4230'],
    { agua: 'ninguno', parque: 'punteado', edificio: 'ninguno' }, 'serif',
    'saturate(1.1) contrast(1.05) brightness(1.03)', 'rgba(244,241,230,0.18)'),
  e('carta-nautica', 'Carta náutica',
    ['#f2ecd8', '#a9c6cc', '#d3d6b8', '#b3ba96', '#e7dcbc', '#f8f3e0', '#7a6a42', '#44525a'],
    { agua: 'ondas', parque: 'ninguno', edificio: 'ninguno' }, 'serif',
    'sepia(0.35) hue-rotate(10deg) contrast(0.98)', 'rgba(169,198,204,0.18)'),
  e('pizarra', 'Pizarra',
    ['#2f3a3a', '#3d5454', '#42524a', '#37473e', '#46545a', '#e8e6da', '#f4f1e2', '#f0eee2'],
    { agua: 'rayado', parque: 'punteado', edificio: 'ninguno' }, 'manuscrita',
    'invert(0.88) grayscale(0.5) contrast(0.95)', 'rgba(47,58,58,0.35)'),
  e('oscuro-nocturno', 'Oscuro nocturno',
    ['#141a26', '#1d2f47', '#1e2f28', '#18271f', '#232c3d', '#39445c', '#c9a959', '#d8dee9'],
    { agua: 'ninguno', parque: 'ninguno', edificio: 'ninguno' }, 'sans',
    'invert(0.9) hue-rotate(190deg) saturate(0.9) brightness(0.9)', 'rgba(20,26,38,0.4)'),
  e('papel-kraft', 'Papel kraft',
    ['#c9a876', '#a8b09a', '#b3ac7e', '#8f945f', '#d9bc8c', '#e8d5ae', '#7a5a30', '#4a3418'],
    { agua: 'rayado', parque: 'punteado', edificio: 'ninguno' }, 'manuscrita',
    'sepia(0.75) contrast(1.02) brightness(0.98)', 'rgba(201,168,118,0.3)'),
  e('atlas-escolar', 'Atlas escolar',
    ['#f7f0d8', '#8fc1dd', '#b5d69a', '#77ab63', '#f2d492', '#fffdf2', '#e8a33d', '#3a4a5a'],
    { agua: 'ninguno', parque: 'ninguno', edificio: 'ninguno' }, 'sans',
    'saturate(1.3) brightness(1.05)', 'rgba(247,240,216,0.15)'),
  // --- Tanda extra aprobada por Aitor ---
  e('azulejo', 'Azulejo',
    ['#f4f7fa', '#2e6da8', '#b9d2e6', '#7fa8c9', '#dbe9f4', '#ffffff', '#1d4e7e', '#173d63'],
    { agua: 'azulejo', parque: 'azulejo', edificio: 'azulejo' }, 'serif',
    'grayscale(0.5) hue-rotate(185deg) saturate(1.8) brightness(1.06)', 'rgba(46,109,168,0.14)'),
  e('camino', 'Camino',
    ['#efe0bd', '#b7bf9d', '#c9c493', '#9aa06b', '#e3cd9c', '#f7ecc9', '#96682e', '#54401c'],
    { agua: 'ondas', parque: 'punteado', edificio: 'ninguno' }, 'serif',
    'sepia(0.7) saturate(1.1) contrast(1.02)', 'rgba(239,224,189,0.28)'),
  e('plano-metro', 'Plano de metro',
    ['#f5f5f2', '#bcd9ea', '#cfe6c3', '#a9cf9b', '#e8e8e2', '#ffffff', '#d43d2a', '#222222'],
    { agua: 'ninguno', parque: 'ninguno', edificio: 'ninguno' }, 'sans',
    'saturate(1.15) contrast(1.12) brightness(1.06)', 'rgba(245,245,242,0.2)'),
  e('topografico', 'Topográfico clásico',
    ['#f2eedd', '#a9c8d8', '#cfe0bd', '#9db98a', '#e8d9b8', '#fbf7e8', '#b45a32', '#4a4636'],
    { agua: 'ninguno', parque: 'ninguno', edificio: 'ninguno' }, 'sans',
    'sepia(0.3) saturate(1.05) contrast(1.03)', 'rgba(242,238,221,0.2)'),
  e('vidriera', 'Vidriera',
    ['#2b2b3a', '#2e6fb0', '#3f9e4d', '#2c7a3a', '#e8a33d', '#f2e8c9', '#c73e2e', '#f6efdc'],
    { agua: 'ninguno', parque: 'ninguno', edificio: 'ninguno' }, 'serif',
    'saturate(1.9) contrast(1.35) brightness(0.95)', 'rgba(43,43,58,0.22)'),
  e('bordado', 'Bordado',
    ['#f6efe0', '#8fb6c4', '#b5cc9a', '#7fa36b', '#eed9b0', '#fdf8ec', '#c25e4a', '#5a4632'],
    { agua: 'zigzag', parque: 'puntos', edificio: 'rayado-cruzado' }, 'manuscrita',
    'saturate(1.2) contrast(1.05) sepia(0.18)', 'rgba(246,239,224,0.2)'),
  e('manga', 'Manga',
    ['#ffffff', '#d9d9d9', '#e6e6e6', '#c4c4c4', '#efefef', '#ffffff', '#111111', '#111111'],
    { agua: 'trama', parque: 'puntos', edificio: 'trama' }, 'sans',
    'grayscale(1) contrast(1.45) brightness(1.05)', 'rgba(255,255,255,0.12)'),
  e('neon', 'Neón',
    ['#0b0b18', '#123a5e', '#12352a', '#0f2c22', '#1a1a30', '#3a3a6e', '#ff2e88', '#e8f6ff'],
    { agua: 'ninguno', parque: 'ninguno', edificio: 'ninguno' }, 'mono',
    'invert(0.92) saturate(2.2) hue-rotate(200deg) contrast(1.2)', 'rgba(11,11,24,0.42)'),
];

export const ESTILO_POR_ID = new Map(ESTILOS.map((estilo) => [estilo.id, estilo]));

export function obtenerEstilo(id: string): Estilo {
  return ESTILO_POR_ID.get(id) ?? ESTILOS[3]; // acuarela
}

export function paletaEfectiva(estilo: Estilo, personalizada: Partial<Paleta>): Paleta {
  return { ...estilo.paleta, ...personalizada };
}

export const FUENTES_CSS: Record<FamiliaFuente, string> = {
  serif: 'Georgia, "Times New Roman", serif',
  sans: 'system-ui, "Segoe UI", Arial, sans-serif',
  mono: '"Courier New", ui-monospace, monospace',
  manuscrita: '"Segoe Print", "Bradley Hand", "Comic Sans MS", cursive',
};

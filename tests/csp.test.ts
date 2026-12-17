import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

// Regresión 16-12-2026: producción sirvió JS nuevo con la CSP antigua
// (connect-src con photon.komoot.io) y la búsqueda quedó bloqueada.
// Este test obliga a que la CSP de public/_headers y la meta de
// index.html permitan exactamente los hosts que usa el código.

const leer = (ruta: string) => readFileSync(new URL(`../${ruta}`, import.meta.url), 'utf8');

function hostsDeConnectSrc(csp: string): string[] {
  const directiva = csp.split(';').map((d) => d.trim()).find((d) => d.startsWith('connect-src'));
  if (!directiva) throw new Error('Falta connect-src en la CSP');
  return directiva.split(/\s+/).slice(1).sort();
}

function cspDeCabecera(): string {
  const linea = leer('public/_headers').split('\n')
    .find((l) => l.trim().startsWith('Content-Security-Policy:'));
  if (!linea) throw new Error('Falta la cabecera Content-Security-Policy en public/_headers');
  return linea.split('Content-Security-Policy:')[1].trim();
}

function cspDeMeta(): string {
  const coincidencia = leer('index.html')
    .match(/<meta http-equiv="Content-Security-Policy" content="([^"]+)"/);
  if (!coincidencia) throw new Error('Falta la meta Content-Security-Policy en index.html');
  return coincidencia[1];
}

function hostsUsadosEnCodigo(): string[] {
  const codigo = leer('src/buscador.ts') + leer('src/mapa.ts');
  const hosts = new Set<string>();
  for (const [, host] of codigo.matchAll(/https:\/\/([a-z0-9.-]+)/g)) {
    if (host !== 'mapaitor.pages.dev') hosts.add(`https://${host}`);
  }
  return [...hosts].sort();
}

describe('CSP coherente con el código', () => {
  it('connect-src de _headers permite exactamente los hosts usados', () => {
    // Hosts del código (teselas + buscadores) y el del tracker propio de
    // Aitor, que va insertado en el HTML y hace beacon a su propio host.
    expect(hostsDeConnectSrc(cspDeCabecera())).toEqual([
      "'self'",
      'https://aitors-hub-dashboard.asanchezgu.workers.dev',
      ...hostsUsadosEnCodigo(),
    ].sort());
  });

  it('script-src permite el tracker y nada más externo', () => {
    for (const csp of [cspDeCabecera(), cspDeMeta()]) {
      const directiva = csp.split(';').map((d) => d.trim())
        .find((d) => d.startsWith('script-src'))!;
      expect(directiva.split(/\s+/).slice(1).sort()).toEqual([
        "'self'", 'blob:',
        'https://aitors-hub-dashboard.asanchezgu.workers.dev',
      ].sort());
    }
  });

  it('connect-src de la meta de index.html coincide con la cabecera', () => {
    expect(hostsDeConnectSrc(cspDeMeta())).toEqual(hostsDeConnectSrc(cspDeCabecera()));
  });

  it('img-src y font-src permiten los dos proveedores de teselas', () => {
    for (const csp of [cspDeCabecera(), cspDeMeta()]) {
      for (const nombre of ['img-src', 'font-src']) {
        const directiva = csp.split(';').map((d) => d.trim())
          .find((d) => d.startsWith(nombre))!;
        expect(directiva).toContain('https://tiles.openfreemap.org');
        expect(directiva).toContain('https://tiles.versatiles.org');
      }
    }
  });

  it('photon.komoot.io ya no aparece en ninguna CSP', () => {
    expect(cspDeCabecera()).not.toContain('photon');
    expect(cspDeMeta()).not.toContain('photon');
  });

  it('la meta no lleva frame-ancestors (no lo admite) y la cabecera sí', () => {
    expect(cspDeMeta()).not.toContain('frame-ancestors');
    expect(cspDeCabecera()).toContain("frame-ancestors 'none'");
  });

  it('el HTML se sirve con no-cache para no mezclar versiones', () => {
    const cabeceras = leer('public/_headers');
    expect(cabeceras).toMatch(/\/index\.html\s*\n\s*Cache-Control: no-cache/);
  });
});

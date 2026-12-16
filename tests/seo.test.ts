import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const leer = (ruta: string) => readFileSync(new URL(`../${ruta}`, import.meta.url), 'utf8');
const PAGINAS = ['index.html', 'public/acerca-de.html', 'public/privacidad.html', 'public/licencias.html'];

describe('SEO y metadatos', () => {
  it('index lleva canonical, OG/Twitter completos y verificación de Google', () => {
    const html = leer('index.html');
    expect(html).toContain('<link rel="canonical" href="https://mapaitor.pages.dev/" />');
    expect(html).toContain('property="og:image" content="https://mapaitor.pages.dev/og-image.png"');
    expect(html).toContain('property="og:image:width" content="1200"');
    expect(html).toContain('property="og:image:height" content="630"');
    expect(html).toContain('name="twitter:card" content="summary_large_image"');
    expect(html).toMatch(/name="google-site-verification" content="[^"]+"/);
    expect(html).toContain('name="theme-color"');
  });

  it('el JSON-LD de index y Acerca de es válido y coherente', () => {
    for (const pagina of ['index.html', 'public/acerca-de.html']) {
      const html = leer(pagina);
      const bloque = html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/);
      expect(bloque, pagina).not.toBeNull();
      const datos = JSON.parse(bloque![1]);
      const texto = JSON.stringify(datos);
      expect(texto).toContain('https://mapaitor.pages.dev/');
      expect(texto).toContain('https://aitorsanchez.pages.dev');
      expect(texto).toContain('https://aitorsanchez.pages.dev/contacto');
      expect(texto).toContain('Aitor Sánchez Gutiérrez');
      expect(texto).not.toContain('aggregateRating');
    }
  });

  it('og-image.png mide exactamente 1200x630', () => {
    const png = readFileSync(new URL('../public/og-image.png', import.meta.url));
    expect(png.readUInt32BE(16)).toBe(1200);
    expect(png.readUInt32BE(20)).toBe(630);
  });

  it('robots y sitemap apuntan a las URLs reales', () => {
    expect(leer('public/robots.txt')).toContain('Sitemap: https://mapaitor.pages.dev/sitemap.xml');
    const sitemap = leer('public/sitemap.xml');
    for (const url of ['https://mapaitor.pages.dev/', 'acerca-de.html', 'privacidad.html', 'licencias.html']) {
      expect(sitemap).toContain(url);
    }
  });

  it('todas las páginas llevan el tracker de Aitor y el footer completo', () => {
    for (const pagina of PAGINAS) {
      const html = leer(pagina);
      expect(html, pagina).toContain('aitors-hub-dashboard.asanchezgu.workers.dev/tracker.js');
      expect(html, pagina).toContain('data-app="mapaitor"');
      expect(html, pagina).toContain('Autor: Aitor Sánchez Gutiérrez. © 2026 - Todos los derechos reservados.');
      expect(html, pagina).toContain('/acerca-de.html');
      expect(html, pagina).toContain('/privacidad.html');
      expect(html, pagina).toContain('https://aitorhub.vercel.app/');
    }
  });

  it('la licencia MIT estándar existe con el copyright de Aitor', () => {
    const licencia = leer('LICENSE');
    expect(licencia).toContain('MIT License');
    expect(licencia).toContain('Copyright (c) 2026 Aitor Sánchez Gutiérrez');
  });

  it('Acerca de muestra la og-image con dimensiones y alt', () => {
    const html = leer('public/acerca-de.html');
    expect(html).toMatch(/<img src="\/og-image\.png" width="1200" height="630" alt="[^"]+"/);
  });
});

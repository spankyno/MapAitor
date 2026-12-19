# MapAitor

Mapas póster dibujados a mano, en español, gratis y sin registro.
Busca un lugar, elige uno de los **28 estilos propios**, añade tus rutas
y fotos georreferenciadas para verlas sobre el mapa, y descarga el
resultado listo para imprimir o compartir, **con cajetín o solo el mapa**.
Por defecto el mapa se ofrece en **A4 apaisado** (3508 × 2480 px a 300 dpi).

Pensado solo para **ordenador de escritorio** y construido bajo un
principio: simplicidad de uso y de apariencia.

## Qué hace

- **Buscar lugares** con autocompletado de ciudades y pueblos (Open-Meteo,
  gratuito y sin clave); para una calle o un lugar concreto, escribe y pulsa
  Intro (búsqueda exacta con Nominatim, solo bajo demanda, como exige su
  política de uso). Encuadrar, acercar, girar, bloquear el mapa y alternar
  mapa plano/dibujado.
- **28 estilos** definidos como datos: Lápiz, Tinta china, Bolígrafo azul,
  Acuarela, Blueprint, Papel vintage, Mapa del tesoro, Grabado, Linograbado,
  Risografía, Pop, Bauhaus, Art déco, Mediterráneo, Alpino, Carta náutica,
  Pizarra, Oscuro nocturno, Papel kraft, Atlas escolar, Azulejo, Camino,
  Plano de metro, Topográfico clásico, Vidriera, Bordado, Manga y Neón.
  Las miniaturas de estilo se generan con tu encuadre actual.
- **Aspereza del trazo** ajustable y **editor de colores por capas**
  (fondo, agua, parques, bosques, edificios, calles, etiquetas).
- **Densidad de etiquetas** (pocas / normal / muchas) y opción de ocultar
  edificios, calles menores, etiquetas y puntos de interés.
- **Capas del usuario solo para visualizar** — no se calcula nada con ellas
  (sin distancia, desnivel ni estadísticas): GPX, KML, KMZ, GeoJSON, TCX y
  FIT. Cada capa se puede renombrar, mostrar/ocultar, colorear, cambiar
  grosor y opacidad, reordenar, encuadrar y eliminar. Los waypoints se
  dibujan como pines con su nombre.
- **Pines de fotos georreferenciadas** (JPEG, PNG, WebP y HEIC/HEIF cuando
  el navegador sabe decodificarlo): se lee el GPS del EXIF en tu navegador
  y la foto se coloca como miniatura en su coordenada, con marco polaroid,
  circular o sin marco. Las fotos sin GPS se avisan y no se colocan.
- **Notas propias** manuscritas sobre el mapa, con texto, color y tamaño.
  Al pasar el ratón aparece su asa de agarre y se mueven arrastrándolas
  desde cualquier parte de su zona, sin que salten al cursor.
- **Pan con ratón** para encuadrar la zona: arrastrar el mapa lo desplaza
  siguiendo el cursor y la rueda acerca/aleja sobre el punto señalado
  (control propio sobre la zona del mapa, sin depender de los handlers
  internos de MapLibre). Las capas, fotos y notas permanecen alineadas
  durante pan y zoom.
  Al añadir una capa, el mapa se encuadra automáticamente a ella.
- **Salida con cajetín o solo el mapa.** El cajetín incluye título,
  subtítulo o fecha, coordenadas, **leyenda automática** de capas y fotos,
  **brújula** según la rotación, **escala gráfica** y **QR opcional** al
  enlace compartido. En modo «solo el mapa» la imagen va a sangre completa.
- **Descarga en PNG, JPG, WebP y PDF**, en tamaños predefinidos
  (A5–A2 a 300 dpi, pantallas, Instagram) o personalizado en mm y dpi.
- **Compartir** con panel propio: enlace visible, botón de copiar con
  confirmación, código QR grande de vista previa y envío directo por
  WhatsApp o correo. El enlace lleva el diseño (lugar, estilo, notas y
  salida) en la URL con una codificación binaria compacta (un diseño
  típico, unos 90 caracteres), para que el QR sea poco denso y la
  cámara del móvil lo lea bien; los enlaces antiguos siguen abriéndose.
  **No lleva tus capas ni tus fotos**.
- **Guardado automático** en tu navegador con recuperación al volver y
  **guardar/abrir proyecto** como archivo JSON (con capas y fotos).
- **Interfaz premium y sencilla**: iconos SVG propios, póster enmarcado
  sobre fondo neutro, pestañas segmentadas, avisos tipo toast y atajos de
  teclado discretos (`/` para buscar, `1`–`4` para cambiar de pestaña).

Tus archivos no salen de tu navegador: todo se procesa en local y no hay
backend ni cuentas.

## Limitaciones conocidas

- **No hay exportación SVG.** Sin un render vectorial fiel sería engañoso
  ofrecer un SVG con la imagen incrustada. PNG/JPG/WebP/PDF sí son fieles
  a la vista previa.
- **HEIC** depende del navegador: Safari lo decodifica; Chrome/Edge en
  Windows normalmente no. En ese caso la app avisa y pide convertir la
  foto a JPEG antes de añadirla.
- **FIT** se lee con la librería `fit-file-parser`; si un archivo concreto
  no trae posiciones legibles, la app lo dice y no inventa la ruta.
- La resolución máxima de salida es de **9000 px** por el lado mayor
  (límite práctico del navegador); si pides más, se reduce y se avisa.
- Las miniaturas de estilo son una **aproximación** generada desde tu
  encuadre actual; el estilo real se aplica al hacer clic.
- Solo escritorio: en pantallas estrechas se muestra un aviso.

## Ejecutar en local

Requisitos: Node.js 20 o superior.

```bash
npm install
npm run dev      # servidor de desarrollo
npm test         # pruebas unitarias
npm run build    # genera dist/
npm run preview  # sirve dist/ en local
```

## Subir a GitHub

```bash
git init
git add .
git commit -m "MapAitor"
git branch -M main
git remote add origin https://github.com/TU-USUARIO/MapAitor.git
git push -u origin main
```

(`node_modules/` y `dist/` ya están en `.gitignore`.)

## Desplegar en Cloudflare Pages

1. En Cloudflare: **Workers & Pages → Create → Pages → Connect to Git**
   y elige el repositorio de MapAitor.
2. Configuración de build exacta:
   - **Framework preset:** None (o Vite, da igual si rellenas lo siguiente)
   - **Build command:** `npm run build`
   - **Build output directory:** `dist`
   - **Root directory:** `/` (la raíz del repo)
3. **Sin variables de entorno.** No hace falta ninguna: las teselas de
   OpenFreeMap, VersaTiles y los buscadores son gratuitos y sin clave.
4. Deploy. Cada `git push` a `main` redespliega automáticamente.

Las cabeceras de seguridad van en `public/_headers` y Cloudflare Pages
las aplica solo; la misma CSP va también como meta en `index.html`.
Permite únicamente los hosts reales que usa la app:
`tiles.openfreemap.org` (teselas y glifos),
`geocoding-api.open-meteo.com` (autocompletado de lugares),
`nominatim.openstreetmap.org` (búsqueda exacta al pulsar Intro) y el
dominio del tracker propio de visitas.

### Si la búsqueda falla tras actualizar (CSP antigua en producción)

Síntoma en la consola del navegador: la búsqueda se bloquea por
«Content Security Policy» y la directiva citada menciona
`photon.komoot.io`. Eso significa que producción sirve el JS nuevo con
la cabecera CSP antigua: el archivo `public/_headers` no se actualizó
al subir el ZIP, o quedó cacheado. La meta CSP de `index.html` no basta
para arreglarlo, porque el navegador aplica las dos políticas a la vez
y la antigua sigue bloqueando. Pasos exactos:

1. En GitHub, abre el repositorio y entra en `public/_headers`.
   Comprueba que contiene el texto `geocoding-api.open-meteo.com` y que
   **no** contiene `photon`. Si no es así, ese archivo no se sustituyó:
   súbelo de nuevo (o edítalo en GitHub pegando el contenido del ZIP).
2. Haz commit del cambio en `main` y espera a que Cloudflare Pages
   termine el redespliegue (Workers & Pages → tu proyecto → el último
   despliegue debe decir «Success»).
3. Recarga la página con **Ctrl+F5** (o ábrela en una ventana privada)
   para evitar la caché de tu navegador.
4. Para comprobar que la CSP nueva está activa: pulsa **F12**, ve a la
   pestaña **Red**, recarga, haz clic en la primera petición (el
   documento, `mapaitor.pages.dev`) y en **Cabeceras de respuesta**
   busca `content-security-policy`: debe mencionar
   `geocoding-api.open-meteo.com` y `nominatim.openstreetmap.org`, y
   no mencionar `photon`.

## Tracker de visitas

El tracker propio de Aitor para su dashboard ya está implementado tal
cual en `index.html` y en las páginas públicas (`acerca-de.html`,
`privacidad.html`, `licencias.html`). Su dominio está permitido en la
Content-Security-Policy, que vive en dos sitios y debe coincidir en
ambos: `public/_headers` y la meta de `index.html` (directivas
`script-src`, `connect-src` e `img-src`). Si cambias el tracker,
actualiza la CSP en los dos sitios o el navegador lo bloqueará.

## Páginas públicas y SEO

- `/acerca-de.html`: qué es MapAitor, características, stack, autor,
  contacto y privacidad, con la imagen social `og-image.png` (1200 × 630).
- `/privacidad.html`: política de privacidad adaptada a MapAitor.
- `/licencias.html`: licencia MIT del código y atribuciones.
- `robots.txt`, `sitemap.xml`, `manifest.webmanifest`, Open Graph,
  Twitter Cards, JSON-LD y verificación de Google en el HTML.

## Licencias y atribuciones

- Código de MapAitor: **licencia MIT** estándar, Copyright (c) 2026
  Aitor Sánchez Gutiérrez (archivo [LICENSE](LICENSE)). La MIT cubre el
  código; los datos del mapa siguen bajo ODbL con su crédito.

- Datos del mapa: **© OpenStreetMap contributors**, bajo la
  [Open Database License](https://www.openstreetmap.org/copyright).
  El crédito va siempre visible en una esquina, también en la imagen
  descargada y en el modo «solo el mapa»: es una obligación legal de
  los datos, no una marca de terceros. Con cajetín inferior va sobre
  el mapa, justo encima del cajetín, para no tapar nunca el QR.
- Teselas vectoriales: [OpenFreeMap](https://openfreemap.org)
  (© OpenMapTiles, datos de OpenStreetMap), instancia pública gratuita
  sin clave ni límites de vistas. Si OpenFreeMap deja de responder
  —también si ya está caído al abrir la aplicación—, entra
  automáticamente [VersaTiles](https://versatiles.org/terms/)
  (esquema Shortbread, datos de OpenStreetMap, gratuito y sin clave)
  con un aviso discreto en la interfaz; en uso normal no se contacta
  con VersaTiles. Al recargar se vuelve a intentar primero con
  OpenFreeMap.
- Buscador de lugares: autocompletado con la
  [API de geocodificación de Open-Meteo](https://open-meteo.com/en/docs/geocoding-api)
  (datos GeoNames, CC BY 4.0) y búsqueda exacta con
  [Nominatim](https://nominatim.openstreetmap.org) sobre datos
  OpenStreetMap, solo al pulsar Intro y con caché, según su política de uso.
- Librerías: MapLibre GL JS (BSD-3-Clause), Rough.js (MIT),
  fast-xml-parser (MIT), JSZip (MIT/GPL-3.0), exifr (MIT),
  fit-file-parser (MIT), pdf-lib (MIT) y qrcode (MIT).
  Detalle en [LICENSES.md](LICENSES.md) y en la página `/licencias.html`.

MapAitor es una reimplementación limpia e independiente: código, estilos,
textos y recursos son propios.

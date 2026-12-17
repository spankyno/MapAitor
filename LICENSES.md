# Licencias — MapAitor

## Datos y servicios

- **OpenStreetMap**: datos © OpenStreetMap contributors, disponibles bajo
  la Open Database License (ODbL) 1.0.
  https://www.openstreetmap.org/copyright
- **OpenFreeMap / OpenMapTiles**: teselas vectoriales servidas por la
  instancia pública de OpenFreeMap (https://openfreemap.org), con datos de
  OpenStreetMap. Atribución requerida: «© OpenMapTiles Data from
  OpenStreetMap». El proyecto OpenFreeMap es MIT.
- **VersaTiles**: fuente alternativa de emergencia, solo si OpenFreeMap
  no responde. Teselas vectoriales Shortbread de
  https://tiles.versatiles.org, gratuitas y sin clave según sus términos
  de uso (https://versatiles.org/terms/), con datos de OpenStreetMap y
  atribución «© OpenStreetMap contributors». El esquema Shortbread es
  CC0 y no exige atribución adicional.
- **Open-Meteo Geocoding API**: autocompletado de lugares
  (https://geocoding-api.open-meteo.com), gratuito sin clave para uso no
  comercial razonable. Datos de GeoNames, bajo CC BY 4.0.
- **Nominatim** (OpenStreetMap Foundation): búsqueda exacta de calles y
  lugares (https://nominatim.openstreetmap.org), solo bajo demanda del
  usuario (Intro), con caché y máximo 1 petición/segundo, según su
  política de uso. Datos © OpenStreetMap contributors, ODbL 1.0.

## Librerías de código abierto

| Librería | Uso en MapAitor | Licencia |
|---|---|---|
| maplibre-gl | Motor de mapa vectorial | BSD-3-Clause |
| roughjs | Trazo dibujado a mano de capas y notas | MIT |
| fast-xml-parser | Lectura GPX/KML/TCX | MIT |
| jszip | Apertura de KMZ | MIT o GPL-3.0 (doble licencia; se usa bajo MIT) |
| exifr | Lectura de EXIF GPS de las fotos | MIT |
| fit-file-parser | Lectura de archivos FIT | MIT |
| pdf-lib | Generación del PDF | MIT |
| qrcode | Código QR del cajetín | MIT |
| vite, typescript, vitest | Solo en desarrollo (no van en la web) | MIT |

Los textos completos de cada licencia acompañan a cada paquete en
`node_modules/<paquete>/LICENSE` tras ejecutar `npm install`, y los
avisos de copyright de cada autor se conservan en los archivos
distribuidos por npm.

## Código de MapAitor

El código de MapAitor se publica bajo la **licencia MIT** estándar
(archivo `LICENSE` del repositorio), Copyright (c) 2026 Aitor Sánchez
Gutiérrez. La MIT cubre el código, los estilos, los textos y los
recursos gráficos propios; **no** cambia la licencia de los datos del
mapa, que siguen siendo © OpenStreetMap contributors bajo la ODbL, con
el crédito «© OpenStreetMap contributors» siempre visible en el mapa y
en las imágenes generadas. Es una reimplementación limpia e
independiente, sin código ni recursos de terceros más allá de las
librerías y datos citados arriba.

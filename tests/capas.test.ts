import { describe, expect, it } from 'vitest';
import {
  limitesCapa, parsearGeoJson, parsearGpx, parsearKml, parsearTcx,
} from '../src/capas';
import type { CapaUsuario } from '../src/estado';

describe('GPX', () => {
  it('lee tracks con varios segmentos, rutas y waypoints con nombre', () => {
    const gpx = `<?xml version="1.0" encoding="UTF-8"?>
<gpx version="1.1" creator="prueba" xmlns="http://www.topografix.com/GPX/1/1">
  <wpt lat="42.3448" lon="-3.6812"><name>Catedral</name></wpt>
  <trk><name>Ruta</name>
    <trkseg>
      <trkpt lat="42.34" lon="-3.68"><ele>860</ele></trkpt>
      <trkpt lat="42.35" lon="-3.67"></trkpt>
    </trkseg>
    <trkseg>
      <trkpt lat="42.36" lon="-3.66"></trkpt>
      <trkpt lat="42.37" lon="-3.65"></trkpt>
    </trkseg>
  </trk>
  <rte><rtept lat="42.30" lon="-3.70"/><rtept lat="42.31" lon="-3.69"/></rte>
</gpx>`;
    const { lineas, puntos } = parsearGpx(gpx);
    expect(lineas).toHaveLength(3);
    expect(lineas[0]).toEqual([[-3.68, 42.34], [-3.67, 42.35]]);
    expect(puntos).toEqual([{ lng: -3.6812, lat: 42.3448, nombre: 'Catedral' }]);
  });

  it('descarta coordenadas imposibles y el punto 0,0', () => {
    const gpx = `<gpx><trk><trkseg>
      <trkpt lat="0" lon="0"/><trkpt lat="999" lon="-3.6"/>
      <trkpt lat="42.34" lon="-3.68"/><trkpt lat="42.35" lon="-3.67"/>
    </trkseg></trk></gpx>`;
    const { lineas } = parsearGpx(gpx);
    expect(lineas[0]).toHaveLength(2);
  });

  it('un GPX sin geometría devuelve listas vacías', () => {
    expect(parsearGpx('<gpx><metadata><name>x</name></metadata></gpx>'))
      .toEqual({ lineas: [], puntos: [] });
  });
});

describe('KML', () => {
  it('lee LineString, Point y gx:Track con namespaces', () => {
    const kml = `<?xml version="1.0"?>
<kml xmlns="http://www.opengis.net/kml/2.2" xmlns:gx="http://www.google.com/kml/ext/2.2">
<Document>
  <Placemark><name>Camino</name>
    <LineString><coordinates>-3.68,42.34,860 -3.67,42.35,865
      -3.66,42.36,870</coordinates></LineString>
  </Placemark>
  <Placemark><name>Mirador</name>
    <Point><coordinates>-3.69,42.33,900</coordinates></Point>
  </Placemark>
  <Placemark><name>Grabación</name>
    <gx:Track><gx:coord>-3.70 42.32 850</gx:coord><gx:coord>-3.69 42.33 855</gx:coord></gx:Track>
  </Placemark>
</Document></kml>`;
    const { lineas, puntos } = parsearKml(kml);
    expect(lineas).toHaveLength(2);
    expect(lineas[0][0]).toEqual([-3.68, 42.34]);
    expect(puntos).toEqual([{ lng: -3.69, lat: 42.33, nombre: 'Mirador' }]);
  });
});

describe('TCX', () => {
  it('lee la posición de cada Trackpoint e ignora los sin posición', () => {
    const tcx = `<?xml version="1.0"?>
<TrainingCenterDatabase xmlns="http://www.garmin.com/xmlschemas/TrainingCenterDatabase/v2">
 <Activities><Activity><Lap><Track>
  <Trackpoint><Position><LatitudeDegrees>42.34</LatitudeDegrees>
    <LongitudeDegrees>-3.68</LongitudeDegrees></Position></Trackpoint>
  <Trackpoint><HeartRateBpm><Value>120</Value></HeartRateBpm></Trackpoint>
  <Trackpoint><Position><LatitudeDegrees>42.35</LatitudeDegrees>
    <LongitudeDegrees>-3.67</LongitudeDegrees></Position></Trackpoint>
 </Track></Lap></Activity></Activities>
</TrainingCenterDatabase>`;
    const { lineas } = parsearTcx(tcx);
    expect(lineas).toEqual([[[-3.68, 42.34], [-3.67, 42.35]]]);
  });
});

describe('GeoJSON', () => {
  it('respeta el orden lng,lat y lee colecciones mixtas', () => {
    const geojson = JSON.stringify({
      type: 'FeatureCollection',
      features: [
        {
          type: 'Feature',
          properties: { name: 'Ruta' },
          geometry: { type: 'LineString', coordinates: [[-3.68, 42.34], [-3.67, 42.35]] },
        },
        {
          type: 'Feature',
          properties: { name: 'Fuente' },
          geometry: { type: 'Point', coordinates: [-3.69, 42.33] },
        },
        {
          type: 'Feature',
          properties: {},
          geometry: {
            type: 'MultiLineString',
            coordinates: [[[-3.6, 42.3], [-3.59, 42.31]], [[-3.58, 42.32], [-3.57, 42.33]]],
          },
        },
      ],
    });
    const { lineas, puntos } = parsearGeoJson(geojson);
    expect(lineas).toHaveLength(3);
    expect(lineas[0][0]).toEqual([-3.68, 42.34]);
    expect(puntos).toEqual([{ lng: -3.69, lat: 42.33, nombre: 'Fuente' }]);
  });

  it('acepta una geometría suelta y polígonos', () => {
    const { lineas } = parsearGeoJson(JSON.stringify({
      type: 'Polygon',
      coordinates: [[[-3.7, 42.3], [-3.6, 42.3], [-3.6, 42.4], [-3.7, 42.3]]],
    }));
    expect(lineas[0]).toHaveLength(4);
  });
});

describe('límites de capa', () => {
  it('calcula la caja envolvente para encuadrar', () => {
    const capa: CapaUsuario = {
      id: 'c1', nombre: 'x', visible: true, color: '#000000', grosor: 3, opacidad: 1,
      lineas: [[[-3.7, 42.3], [-3.6, 42.4]]],
      puntos: [{ lng: -3.65, lat: 42.5, nombre: '' }],
    };
    expect(limitesCapa(capa)).toEqual([-3.7, 42.3, -3.6, 42.5]);
  });
});

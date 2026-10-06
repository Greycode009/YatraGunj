/**
 * The web page shown inside the map WebView: an OpenStreetMap map drawn by
 * MapLibre GL (same library as the admin panel). The React Native side talks to
 * it with small JS calls (window.__setMarkers, __flyTo, __fit) and it answers
 * with postMessage({ type: 'ready' | 'center' }).
 *
 * Note: tile.openstreetmap.org is fine for development. For production traffic,
 * switch TILE_URL to a hosted tile provider (MapTiler, Stadia, or self-hosted).
 */
// Pinned with integrity hashes below (the WebView refuses a changed file). Popups aren't
// used here, so the v6.4.1 popup XSS fix doesn't apply; v6 is ES-modules only.
const MAPLIBRE_VERSION = '5.24.0';
const TILE_URL = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';

export function buildMapHtml(center: { lat: number; lng: number }, zoom: number): string {
  return `<!doctype html>
<html>
<head>
<meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no">
<link href="https://unpkg.com/maplibre-gl@${MAPLIBRE_VERSION}/dist/maplibre-gl.css" rel="stylesheet" integrity="sha384-uTttxo/aOKbdE5RlD/SPzSDoDmNvGlUYPjONi2MN/b7c9HPSvW07OIuyP7uL6jxK" crossorigin="anonymous">
<script src="https://unpkg.com/maplibre-gl@${MAPLIBRE_VERSION}/dist/maplibre-gl.js" integrity="sha384-5+cfbwT0iiub6VsQAdn6yz16nr6sDiQoHx6tm4O8OVYXHYOxcffFmCJBL0dgdvGp" crossorigin="anonymous"></script>
<style>
  html, body, #map { margin: 0; padding: 0; width: 100%; height: 100%; background: #e8eef2; }
  .mk { display: flex; align-items: center; justify-content: center; border: 3px solid #fff; box-shadow: 0 2px 6px rgba(0,0,0,.35); }
  .pickup { width: 18px; height: 18px; border-radius: 50%; background: #0F7B3F; }
  .drop { width: 16px; height: 16px; border-radius: 3px; background: #C62828; }
  .auto { width: 38px; height: 38px; border-radius: 50%; background: #0F7B3F; font-size: 20px; }
  .me { width: 16px; height: 16px; border-radius: 50%; background: #1E6FD9; }
</style>
</head>
<body>
<div id="map"></div>
<script>
  // Phone: talk to React Native. Browser preview (iframe): talk to the parent page.
  function send(msg) {
    if (window.ReactNativeWebView) window.ReactNativeWebView.postMessage(JSON.stringify(msg));
    else if (window.parent !== window) { msg.__autorideMap = true; window.parent.postMessage(msg, '*'); }
  }
  window.addEventListener('message', function (e) {
    var d = e.data;
    if (!d || !d.__autoride) return;
    if (d.cmd === 'markers') window.__setMarkers(d.list);
    else if (d.cmd === 'fly') window.__flyTo(d.lat, d.lng, d.zoom);
    else if (d.cmd === 'fit') window.__fit(d.points, d.padding);
  });
  var map = new maplibregl.Map({
    container: 'map',
    style: {
      version: 8,
      sources: { osm: { type: 'raster', tiles: ['${TILE_URL}'], tileSize: 256, maxzoom: 19, attribution: '© OpenStreetMap' } },
      layers: [{ id: 'osm', type: 'raster', source: 'osm' }]
    },
    center: [${center.lng}, ${center.lat}],
    zoom: ${zoom},
    attributionControl: { compact: true }
  });
  var markers = {};
  function makeEl(kind) {
    var d = document.createElement('div');
    d.className = 'mk ' + kind;
    if (kind === 'auto') d.textContent = '🛺';
    return d;
  }
  window.__setMarkers = function (list) {
    var seen = {};
    list.forEach(function (m) {
      seen[m.id] = true;
      if (markers[m.id]) { markers[m.id].setLngLat([m.lng, m.lat]); }
      else { markers[m.id] = new maplibregl.Marker({ element: makeEl(m.kind) }).setLngLat([m.lng, m.lat]).addTo(map); }
    });
    Object.keys(markers).forEach(function (id) { if (!seen[id]) { markers[id].remove(); delete markers[id]; } });
  };
  window.__flyTo = function (lat, lng, zoom) { map.flyTo({ center: [lng, lat], zoom: zoom || map.getZoom() }); };
  window.__fit = function (points, padding) {
    if (!points.length) return;
    if (points.length === 1) { window.__flyTo(points[0].lat, points[0].lng, 16); return; }
    var b = new maplibregl.LngLatBounds();
    points.forEach(function (p) { b.extend([p.lng, p.lat]); });
    map.fitBounds(b, { padding: padding || 60, maxZoom: 16 });
  };
  map.on('moveend', function () { var c = map.getCenter(); send({ type: 'center', lat: c.lat, lng: c.lng }); });
  // Ready right away: markers and camera moves work before the tiles arrive.
  // (Waiting for map 'load' would wait for EVERY tile — slow on mobile data.)
  send({ type: 'ready' });
</script>
</body>
</html>`;
}

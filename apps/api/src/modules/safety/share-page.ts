/**
 * The public "live trip" web page behind share links (/t/<token>).
 * One small HTML file: it asks /api/v1/share/<token> for the trip every 10 s
 * and moves the auto on an OpenStreetMap map. No login, works in any browser.
 *
 * Security: data is put on the page with textContent (never innerHTML), and a
 * strict Content-Security-Policy allows only our own script (nonce) + MapLibre.
 */
import { randomBytes } from 'node:crypto';
import type { Language } from '@autoride/types';
import { type TranslationKey, translate } from '@autoride/i18n';
import { BRAND_LOGO_SVG } from '../../common/brand-logo';

const MAPLIBRE = 'https://unpkg.com/maplibre-gl@5.24.0/dist';
/**
 * Subresource integrity: the browser refuses these files if a single byte differs
 * (protects against a compromised CDN). Recompute when changing the version:
 *   curl -sL <url> | openssl dgst -sha384 -binary | openssl base64 -A
 * (Version 5 is used on purpose: v6 is ES-modules only. The MapLibre XSS fixed in
 * 6.4.1 is in HTML popups, which this page doesn't use.)
 */
const MAPLIBRE_JS_SRI = 'sha384-5+cfbwT0iiub6VsQAdn6yz16nr6sDiQoHx6tm4O8OVYXHYOxcffFmCJBL0dgdvGp';
const MAPLIBRE_CSS_SRI = 'sha384-uTttxo/aOKbdE5RlD/SPzSDoDmNvGlUYPjONi2MN/b7c9HPSvW07OIuyP7uL6jxK';

export function sharePageCsp(nonce: string): string {
  return [
    "default-src 'none'",
    // exact files only (not "anything on unpkg")
    `script-src 'nonce-${nonce}' ${MAPLIBRE}/maplibre-gl.js`,
    `style-src 'unsafe-inline' ${MAPLIBRE}/maplibre-gl.css`,
    "img-src data: blob: https://tile.openstreetmap.org",
    "connect-src 'self' https://tile.openstreetmap.org",
    'worker-src blob:',
    'child-src blob:',
    "base-uri 'none'",
    "form-action 'none'",
    "frame-ancestors 'none'",
  ].join('; ');
}

export function newNonce(): string {
  return randomBytes(16).toString('base64');
}

export function renderSharePage(token: string, language: Language, nonce: string): string {
  const t = (key: string) => translate(language, `share.${key}` as TranslationKey);
  // Texts with {{name}} are filled in by the script; keep the placeholders.
  const texts = {
    searching: t('status.searching'),
    coming: t('status.coming'),
    arrived: t('status.arrived'),
    onTrip: t('status.onTrip'),
    ended: t('status.ended'),
    updated: t('updated'),
    notFound: t('notFound'),
  };
  // JSON inside <script>: escape "<" so the data can never close the tag.
  const config = JSON.stringify({ api: `/api/v1/share/${encodeURIComponent(token)}`, texts }).replace(/</g, '\\u003c');
  const other = language === 'ne' ? { lang: 'en', label: 'English' } : { lang: 'ne', label: 'नेपाली' };
  const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

  return `<!doctype html>
<html lang="${language}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<title>${esc(t('pageTitle'))}</title>
<link rel="stylesheet" href="${MAPLIBRE}/maplibre-gl.css" integrity="${MAPLIBRE_CSS_SRI}" crossorigin="anonymous">
<style>
  * { box-sizing: border-box; }
  body { margin: 0; font-family: system-ui, -apple-system, "Segoe UI", Roboto, sans-serif; background: #f2f4f6; color: #101418; }
  header { background: #0f7b3f; color: #fff; padding: 14px 16px; display: flex; justify-content: space-between; align-items: center; }
  header h1 { margin: 0; font-size: 18px; display: flex; align-items: center; gap: 10px; }
  header .logo svg { width: 32px; height: 32px; display: block; }
  header a { color: #fff; font-size: 14px; }
  #map { height: 55vh; min-height: 280px; }
  .card { background: #fff; margin: 12px; border-radius: 16px; padding: 14px 16px; box-shadow: 0 4px 14px rgba(11,31,20,.08); }
  #status { font-size: 18px; font-weight: 800; }
  .muted { color: #59616b; font-size: 13px; }
  .row { display: flex; justify-content: space-between; gap: 12px; margin-top: 8px; font-size: 15px; }
  .plate { font-family: monospace; font-weight: 800; background: #fff6db; border: 2px solid #101418; border-radius: 6px; padding: 2px 8px; }
  .police { display: block; text-align: center; background: #d32f2f; color: #fff; font-weight: 800; text-decoration: none; padding: 14px; border-radius: 14px; margin: 12px; }
  .auto { font-size: 26px; filter: drop-shadow(0 2px 3px rgba(0,0,0,.35)); }
  footer { text-align: center; padding: 8px 0 20px; }
</style>
</head>
<body>
<header><h1><span class="logo">${BRAND_LOGO_SVG}</span>${esc(t('heading'))}</h1><a href="?lang=${other.lang}">${other.label}</a></header>
<div id="map"></div>
<div class="card">
  <div id="status">…</div>
  <div class="muted" id="updated"></div>
  <div id="rider" hidden>
    <div class="row"><span class="muted">${esc(t('rider'))}</span><strong id="riderName"></strong></div>
    <div class="row"><span class="muted">${esc(t('plate'))}</span><span class="plate" id="plate"></span></div>
  </div>
  <div class="row"><span class="muted">${esc(t('from'))}</span><span id="from"></span></div>
  <div class="row"><span class="muted">${esc(t('to'))}</span><span id="to"></span></div>
</div>
<a class="police" href="tel:100">📞 ${esc(t('police'))}</a>
<footer class="muted">${esc(t('poweredBy'))}</footer>
<script src="${MAPLIBRE}/maplibre-gl.js" integrity="${MAPLIBRE_JS_SRI}" crossorigin="anonymous" nonce="${nonce}"></script>
<script nonce="${nonce}">
(function () {
  var cfg = ${config};
  var $ = function (id) { return document.getElementById(id); };
  var fill = function (text, name) { return text.replace('{{name}}', name || ''); };
  var map = null, autoMarker = null, timer = null;

  function setupMap(trip) {
    map = new maplibregl.Map({
      container: 'map',
      style: { version: 8, sources: { osm: { type: 'raster', tiles: ['https://tile.openstreetmap.org/{z}/{x}/{y}.png'], tileSize: 256, attribution: '© OpenStreetMap' } }, layers: [{ id: 'osm', type: 'raster', source: 'osm' }] },
      center: [trip.pickup.lng, trip.pickup.lat], zoom: 14
    });
    new maplibregl.Marker({ color: '#0f7b3f' }).setLngLat([trip.pickup.lng, trip.pickup.lat]).addTo(map);
    new maplibregl.Marker({ color: '#d32f2f' }).setLngLat([trip.drop.lng, trip.drop.lat]).addTo(map);
    map.fitBounds(new maplibregl.LngLatBounds([trip.pickup.lng, trip.pickup.lat], [trip.pickup.lng, trip.pickup.lat]).extend([trip.drop.lng, trip.drop.lat]), { padding: 60, maxZoom: 16, duration: 0 });
  }

  function statusText(trip) {
    var s = trip.status, name = trip.passengerFirstName;
    if (!trip.live) return cfg.texts.ended;
    if (s === 'REQUESTED' || s === 'BIDDING') return fill(cfg.texts.searching, name);
    if (s === 'ARRIVED') return cfg.texts.arrived;
    if (s === 'IN_PROGRESS') return fill(cfg.texts.onTrip, name);
    return fill(cfg.texts.coming, name);
  }

  function render(trip) {
    if (!map) setupMap(trip);
    $('status').textContent = statusText(trip);
    $('updated').textContent = cfg.texts.updated.replace('{{time}}', new Date(trip.updatedAt).toLocaleTimeString());
    $('from').textContent = trip.pickup.landmark || '📍';
    $('to').textContent = trip.drop.landmark || '🏁';
    if (trip.rider) {
      $('rider').hidden = false;
      $('riderName').textContent = trip.rider.firstName || '—';
      $('plate').textContent = trip.rider.plateNumber || '—';
    }
    if (trip.riderLocation) {
      var pos = [trip.riderLocation.lng, trip.riderLocation.lat];
      if (!autoMarker) {
        var el = document.createElement('div');
        el.className = 'auto';
        el.textContent = '🛺';
        autoMarker = new maplibregl.Marker({ element: el }).setLngLat(pos).addTo(map);
      } else {
        autoMarker.setLngLat(pos);
      }
    }
    if (!trip.live && timer) { clearInterval(timer); timer = null; }
  }

  function load() {
    fetch(cfg.api, { cache: 'no-store' })
      .then(function (r) {
        if (r.status === 404) {
          // expired or wrong link: say so and stop asking
          $('status').textContent = cfg.texts.notFound;
          if (timer) { clearInterval(timer); timer = null; }
          return null;
        }
        return r.ok ? r.json() : null; // other errors: try again in 10 s
      })
      .then(function (trip) { if (trip) render(trip); })
      .catch(function () { /* offline for a moment: try again in 10 s */ });
  }

  load();
  timer = setInterval(load, 10000);
})();
</script>
</body>
</html>`;
}

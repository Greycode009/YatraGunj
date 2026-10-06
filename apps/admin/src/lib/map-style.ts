/**
 * Map setup shared by the live map and the ride map.
 *
 * MapLibre 6 does its heavy work in a Web Worker loaded from a separate file.
 *  - production build: `?worker&url` makes Vite bundle the worker into one
 *    classic script; we hand MapLibre its URL.
 *  - dev server: MapLibre finds its worker next to itself (vite.config.ts keeps
 *    MapLibre out of Vite's pre-bundling so that file is still there).
 */
import * as maplibregl from 'maplibre-gl';
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url';

if (import.meta.env.PROD) maplibregl.setWorkerUrl(workerUrl);

/** OpenStreetMap tiles. */
export const OSM_STYLE: maplibregl.StyleSpecification = {
  version: 8,
  sources: {
    osm: {
      type: 'raster',
      tiles: ['https://tile.openstreetmap.org/{z}/{x}/{y}.png'],
      tileSize: 256,
      maxzoom: 19,
      attribution: '© OpenStreetMap contributors',
    },
  },
  layers: [{ id: 'osm', type: 'raster', source: 'osm' }],
};

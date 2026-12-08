/**
 * Live map of online autos (OpenStreetMap + MapLibre). Positions refresh every 5s.
 *
 * MapLibre isn't a React component, so we create the map once (useEffect) and
 * then add/move/remove markers ourselves whenever new data arrives.
 */
import { useQuery } from '@tanstack/react-query';
import * as maplibregl from 'maplibre-gl';
import { useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { type AdminOnlineDriver, NEPALGUNJ_CENTER } from '@autoride/types';
import { Card, ErrorBox } from '@/components/ui';
import { api } from '@/lib/api';
import { errorMessage, formatTime } from '@/lib/format';
import { OSM_STYLE } from '@/lib/map-style';

function markerElement(): HTMLDivElement {
  const el = document.createElement('div');
  // An auto on duty: a green dot with a white ring, readable on any street.
  el.className = 'h-4 w-4 cursor-pointer rounded-full border-[3px] border-white bg-brand shadow-[0_1px_4px_rgba(25,27,25,0.35)]';
  return el;
}

function popupHtml(d: AdminOnlineDriver, lastGpsLabel: string, openLabel: string): string {
  const escape = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
  return `<div style="font-family:inherit;min-width:160px">
    <div style="font-weight:600">${escape(d.name ?? '—')}</div>
    <div style="font-family:monospace">${escape(d.plateNumber ?? '—')}</div>
    <div>${escape(d.phone)}</div>
    <div style="color:#6e736e;font-size:12px">${escape(lastGpsLabel)}</div>
    <a href="/drivers/${encodeURIComponent(d.userId)}" style="color:#0f7b3f;font-weight:500">${escape(openLabel)}</a>
  </div>`;
}

export function LiveMapPage() {
  const { t } = useTranslation();
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const markersRef = useRef(new Map<string, maplibregl.Marker>());

  const live = useQuery({ queryKey: ['admin', 'live-drivers'], queryFn: api.admin.liveDrivers, refetchInterval: 5000 });

  // Create the map once.
  useEffect(() => {
    if (!containerRef.current) return;
    const map = new maplibregl.Map({
      container: containerRef.current,
      style: OSM_STYLE,
      center: [NEPALGUNJ_CENTER.lng, NEPALGUNJ_CENTER.lat], // MapLibre wants [lng, lat]
      zoom: 13.5,
    });
    map.addControl(new maplibregl.NavigationControl(), 'top-right');
    mapRef.current = map;
    const markers = markersRef.current;
    return () => {
      markers.forEach((m) => m.remove());
      markers.clear();
      map.remove();
      mapRef.current = null;
    };
  }, []);

  // Sync markers with the latest data: add new, move existing, remove gone.
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !live.data) return;
    const markers = markersRef.current;
    const seen = new Set<string>();

    for (const d of live.data) {
      seen.add(d.userId);
      const label = t('adminApp.map.lastGps', { time: formatTime(d.updatedAt) });
      const existing = markers.get(d.userId);
      if (existing) {
        existing.setLngLat([d.lng, d.lat]);
        existing.getPopup()?.setHTML(popupHtml(d, label, t('adminApp.map.openProfile')));
      } else {
        const marker = new maplibregl.Marker({ element: markerElement() })
          .setLngLat([d.lng, d.lat])
          .setPopup(new maplibregl.Popup({ offset: 20 }).setHTML(popupHtml(d, label, t('adminApp.map.openProfile'))))
          .addTo(map);
        markers.set(d.userId, marker);
      }
    }
    for (const [id, marker] of markers) {
      if (!seen.has(id)) {
        marker.remove();
        markers.delete(id);
      }
    }
  }, [live.data, t]);

  const drivers = live.data ?? [];

  return (
    <div className="flex flex-col gap-4 md:h-[calc(100vh-7.5rem)]">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h1 className="text-2xl font-medium tracking-tight">{t('adminApp.map.title')}</h1>
        <div className="text-sm text-slate-500">
          <span className="mr-3 inline-flex items-center gap-2 font-medium text-slate-900">
            {drivers.length > 0 ? <span className="live-dot text-brand" /> : <span className="h-2 w-2 rounded-full bg-slate-300" />}
            {t('adminApp.map.online', { count: drivers.length })}
          </span>
          {t('adminApp.map.updatesEvery')}
        </div>
      </div>
      {live.error && <ErrorBox>{errorMessage(t, live.error)}</ErrorBox>}

      <div className="flex min-h-0 flex-1 flex-col gap-4 md:flex-row">
        <div ref={containerRef} className="h-[60vh] overflow-hidden rounded-xl border border-slate-200 md:h-auto md:min-h-0 md:flex-1" />

        <Card className="max-h-72 w-full shrink-0 overflow-y-auto p-0 md:max-h-none md:w-72">
          {drivers.length === 0 && <div className="p-5 text-sm text-slate-500">{t('adminApp.map.noneOnline')}</div>}
          {drivers.map((d) => (
            <button
              key={d.userId}
              onClick={() => {
                mapRef.current?.flyTo({ center: [d.lng, d.lat], zoom: 16 });
                markersRef.current.get(d.userId)?.togglePopup();
              }}
              className="block w-full border-b border-slate-100 px-4 py-3 text-left hover:bg-slate-50"
            >
              <div className="font-medium">{d.name ?? '—'}</div>
              <div className="font-mono text-xs text-slate-600">{d.plateNumber ?? '—'}</div>
              <div className="text-xs text-slate-400">{formatTime(d.updatedAt)}</div>
            </button>
          ))}
        </Card>
      </div>
    </div>
  );
}

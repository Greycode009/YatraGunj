/**
 * <MapView> — an OpenStreetMap map for both apps (phone version: a WebView).
 * The browser-preview version is MapView.web.tsx (same props); Metro picks the
 * right file automatically by platform.
 *
 *   const mapRef = useRef<MapViewHandle>(null);
 *   <MapView
 *     ref={mapRef}
 *     initialCenter={{ lat: 28.05, lng: 81.61 }}
 *     markers={[{ id: 'pickup', kind: 'pickup', lat, lng }, { id: 'auto', kind: 'auto', lat, lng }]}
 *     showCenterPin                         // a fixed pin in the middle (choose a place by dragging)
 *     onCenterChange={(lat, lng) => ...}    // called when the user stops dragging
 *   />
 *   mapRef.current?.fitTo([pickup, drop]);
 *
 * Works in Expo Go (it's a WebView running MapLibre — no native map SDK or API key).
 */
import { forwardRef, useEffect, useImperativeHandle, useMemo, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { WebView, type WebViewMessageEvent } from 'react-native-webview';
import { buildMapHtml } from './map-html';
import { CenterPin } from './MapPin';
import type { MapViewHandle, MapViewProps } from './map-types';

export type { MapMarker, MapViewHandle, MapViewProps } from './map-types';

export const MapView = forwardRef<MapViewHandle, MapViewProps>(function MapView(props, ref) {
  const { initialCenter, initialZoom = 15, markers = [], showCenterPin, centerPinColor, onCenterChange, style, interactive = true, fitPoints } = props;
  const webRef = useRef<WebView>(null);
  const [ready, setReady] = useState(false);

  // Build the page once; later changes are sent as small JS calls (no reload).
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const html = useMemo(() => buildMapHtml(initialCenter, initialZoom), []);

  const run = (js: string) => webRef.current?.injectJavaScript(`${js}; true;`);

  // Only re-send markers when they actually changed.
  const markersJson = JSON.stringify(markers);
  useEffect(() => {
    if (ready) run(`window.__setMarkers(${markersJson})`);
  }, [ready, markersJson]);


  const fitJson = fitPoints ? JSON.stringify(fitPoints) : null;
  useEffect(() => {
    if (ready && fitJson) run(`window.__fit(${fitJson}, 40)`);
  }, [ready, fitJson]);

  // A camera move asked for before the map loaded would be lost: keep the latest and run it on load.
  const readyRef = useRef(false);
  const pendingCamera = useRef<string | null>(null);
  const camera = (js: string) => {
    if (readyRef.current) run(js);
    else pendingCamera.current = js;
  };
  useEffect(() => {
    if (!ready) return;
    readyRef.current = true;
    if (pendingCamera.current) run(pendingCamera.current);
    pendingCamera.current = null;
  }, [ready]);

  useImperativeHandle(
    ref,
    () => ({
      flyTo: (lat, lng, zoom) => camera(`window.__flyTo(${lat}, ${lng}, ${zoom ?? 'undefined'})`),
      fitTo: (points, padding) => camera(`window.__fit(${JSON.stringify(points)}, ${padding ?? 60})`),
    }),
    [],
  );

  function onMessage(event: WebViewMessageEvent) {
    try {
      const msg = JSON.parse(event.nativeEvent.data) as { type: string; lat?: number; lng?: number };
      if (msg.type === 'ready') setReady(true);
      else if (msg.type === 'center' && msg.lat !== undefined && msg.lng !== undefined) onCenterChange?.(msg.lat, msg.lng);
    } catch {
      // ignore malformed messages
    }
  }

  return (
    <View style={[styles.container, style]} pointerEvents={interactive ? 'auto' : 'none'}>
      <WebView
        ref={webRef}
        source={{ html, baseUrl: 'https://autoride.local' }}
        originWhitelist={['*']}
        onMessage={onMessage}
        javaScriptEnabled
        domStorageEnabled
        style={styles.web}
      />
      {showCenterPin && <CenterPin color={centerPinColor} />}
    </View>
  );
});

const styles = StyleSheet.create({
  // No size here: the screen decides (style={{ flex: 1 }} full screen, or { height: 170 } in a card).
  container: { overflow: 'hidden', backgroundColor: '#e8eef2' },
  web: { flex: 1, backgroundColor: '#e8eef2' },
});

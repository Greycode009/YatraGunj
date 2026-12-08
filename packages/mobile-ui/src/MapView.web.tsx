/**
 * Browser-preview version of <MapView> (used only when the app runs in a web
 * browser for development). Same map page, shown in an <iframe> instead of a
 * WebView, talking through window.postMessage.
 */
import { createElement, forwardRef, useEffect, useImperativeHandle, useMemo, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { buildMapHtml } from './map-html';
import { CenterPin } from './MapPin';
import type { MapViewHandle, MapViewProps } from './map-types';

export type { MapMarker, MapViewHandle, MapViewProps } from './map-types';

export const MapView = forwardRef<MapViewHandle, MapViewProps>(function MapView(props, ref) {
  const { initialCenter, initialZoom = 15, markers = [], showCenterPin, centerPinColor, onCenterChange, style, interactive = true, fitPoints } = props;
  const frameRef = useRef<HTMLIFrameElement | null>(null);
  const [ready, setReady] = useState(false);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const html = useMemo(() => buildMapHtml(initialCenter, initialZoom), []);
  const onCenterRef = useRef(onCenterChange);
  onCenterRef.current = onCenterChange;

  const post = (msg: object) => frameRef.current?.contentWindow?.postMessage({ __autoride: true, ...msg }, '*');

  useEffect(() => {
    const onMessage = (e: MessageEvent) => {
      if (e.source !== frameRef.current?.contentWindow) return;
      const d = e.data as { __autorideMap?: boolean; type?: string; lat?: number; lng?: number };
      if (!d?.__autorideMap) return;
      if (d.type === 'ready') setReady(true);
      else if (d.type === 'center' && d.lat !== undefined && d.lng !== undefined) onCenterRef.current?.(d.lat, d.lng);
    };
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, []);

  const markersJson = JSON.stringify(markers);
  useEffect(() => {
    if (ready) post({ cmd: 'markers', list: JSON.parse(markersJson) as unknown });
  }, [ready, markersJson]);


  const fitJson = fitPoints ? JSON.stringify(fitPoints) : null;
  useEffect(() => {
    if (ready && fitJson) post({ cmd: 'fit', points: JSON.parse(fitJson) as unknown, padding: 40 });
  }, [ready, fitJson]);

  // A camera move asked for before the map loaded would be lost: keep the latest and run it on load.
  const readyRef = useRef(false);
  const pendingCamera = useRef<object | null>(null);
  const camera = (msg: object) => {
    if (readyRef.current) post(msg);
    else pendingCamera.current = msg;
  };
  useEffect(() => {
    if (!ready) return;
    readyRef.current = true;
    if (pendingCamera.current) post(pendingCamera.current);
    pendingCamera.current = null;
  }, [ready]);

  useImperativeHandle(
    ref,
    () => ({
      flyTo: (lat, lng, zoom) => camera({ cmd: 'fly', lat, lng, zoom }),
      fitTo: (points, padding) => camera({ cmd: 'fit', points, padding: padding ?? 60 }),
    }),
    [],
  );

  return (
    <View style={[styles.container, style]} pointerEvents={interactive ? 'auto' : 'none'}>
      {createElement('iframe', {
        ref: frameRef,
        srcDoc: html,
        title: 'map',
        style: { border: 0, width: '100%', height: '100%', flex: 1, display: 'block' },
      })}
      {showCenterPin && <CenterPin color={centerPinColor} />}
    </View>
  );
});

const styles = StyleSheet.create({
  // No size here: the screen decides (style={{ flex: 1 }} full screen, or { height: 170 } in a card).
  container: { overflow: 'hidden', backgroundColor: '#e8eef2' },
});

import type { ViewStyle } from 'react-native';

export interface MapMarker {
  id: string;
  lat: number;
  lng: number;
  kind: 'pickup' | 'drop' | 'auto' | 'me';
}

export interface MapViewHandle {
  flyTo(lat: number, lng: number, zoom?: number): void;
  fitTo(points: Array<{ lat: number; lng: number }>, padding?: number): void;
}

export interface MapViewProps {
  initialCenter: { lat: number; lng: number };
  initialZoom?: number;
  markers?: MapMarker[];
  showCenterPin?: boolean;
  /** Colour of the centre pin (green = pickup, red = drop). */
  centerPinColor?: string;
  onCenterChange?: (lat: number, lng: number) => void;
  /** Zoom so all these points are visible (re-fits when they change). */
  fitPoints?: Array<{ lat: number; lng: number }>;
  /** false = a small preview map that can't be dragged (e.g. inside a card). */
  interactive?: boolean;
  style?: ViewStyle;
}

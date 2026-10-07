/**
 * Well-known spots in Nepalgunj, used to describe a pin when the rider didn't
 * type a landmark: "Near Dhamboji Chowk · 350 m". No paid geocoding API needed.
 *
 * Coordinates are approximate — adjust them (or add more places) after a
 * site check. Keep names in both languages.
 */
import type { LatLng } from './common';

export interface KnownPlace {
  en: string;
  ne: string;
  lat: number;
  lng: number;
}

export const NEPALGUNJ_PLACES: readonly KnownPlace[] = [
  { en: 'Dhamboji Chowk', ne: 'धम्बोजी चोक', lat: 28.0515, lng: 81.6195 },
  { en: 'BP Chowk', ne: 'बीपी चोक', lat: 28.057, lng: 81.616 },
  { en: 'Nepalgunj Bus Park', ne: 'नेपालगञ्ज बसपार्क', lat: 28.0645, lng: 81.6105 },
  { en: 'Surkhet Road', ne: 'सुर्खेत रोड', lat: 28.068, lng: 81.623 },
  { en: 'Ganesh Man Chowk', ne: 'गणेशमान चोक', lat: 28.0525, lng: 81.6225 },
  { en: 'Tribhuvan Chowk', ne: 'त्रिभुवन चोक', lat: 28.0498, lng: 81.6143 },
  { en: 'Bheri Hospital', ne: 'भेरी अस्पताल', lat: 28.0602, lng: 81.6168 },
  { en: 'Nepalgunj Airport', ne: 'नेपालगञ्ज विमानस्थल', lat: 28.1036, lng: 81.667 },
  { en: 'Jamunaha Border', ne: 'जमुनाहा नाका', lat: 28.035, lng: 81.6018 },
  { en: 'Pushpalal Chowk', ne: 'पुष्पलाल चोक', lat: 28.0555, lng: 81.6265 },
];

function metersBetween(a: LatLng, b: LatLng): number {
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * 6_371_000 * Math.asin(Math.sqrt(h));
}

/** The closest known spot to a point (within 3 km), with the distance to it. */
export function nearestPlace(point: LatLng): { place: KnownPlace; distanceMeters: number } | null {
  let best: { place: KnownPlace; distanceMeters: number } | null = null;
  for (const place of NEPALGUNJ_PLACES) {
    const d = metersBetween(point, place);
    if (!best || d < best.distanceMeters) best = { place, distanceMeters: d };
  }
  return best && best.distanceMeters <= 3000 ? best : null;
}

// ---------------------------------------------------------------- saved places (passenger)

export type SavedPlaceKind = 'HOME' | 'WORK';

/** A passenger's Home / Work shortcut. */
export interface SavedPlace {
  kind: SavedPlaceKind;
  lat: number;
  lng: number;
  landmark: string | null;
}

/** Where the passenger went recently (from completed rides, newest first). */
export interface RecentPlace {
  lat: number;
  lng: number;
  landmark: string | null;
  /** when they last went there */
  lastUsedAt: string;
}

export interface SavedPlacesView {
  saved: SavedPlace[];
  recent: RecentPlace[];
}

export const RECENT_PLACES_LIMIT = 5;

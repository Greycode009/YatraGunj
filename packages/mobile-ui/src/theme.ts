/**
 * One place for colours, sizes and shadows, shared by the rider and driver apps.
 * Rules: big text and buttons, strong contrast (cheap screens, bright sunlight),
 * quiet surfaces. Green marks the main action; everything else stays neutral.
 */
import type { TextStyle, ViewStyle } from 'react-native';

export const colors = {
  primary: '#0F7B3F', // e-rickshaw green: the main action, selection, one key figure
  primaryDark: '#0A5A2D',
  primaryLight: '#E8F2EC',
  accent: '#F5B400', // auto-rickshaw yellow: small notes only (plate, "online")
  accentLight: '#FBF1D3',
  danger: '#C62828',
  dangerBg: '#FBEBEA',
  warning: '#8A5A00',
  warningBg: '#FBF1DE',
  successBg: '#E8F2EC',
  info: '#2F5F9E',
  infoBg: '#EBF0F7',
  /** Primary text. */
  text: '#191B19',
  /** Secondary text. */
  muted: '#535853',
  /** Meta, captions, icons. Still ~4.6:1 on white. */
  subtle: '#6E736E',
  /** Hairlines (text at ~10%). */
  border: '#E5E5E1',
  /** Page background: neutral with a hint of warm daylight. */
  background: '#F5F5F2',
  /** Raised controls on the page: inputs, segmented controls, steppers. */
  raised: '#EEEEEA',
  card: '#FFFFFF',
  white: '#FFFFFF',
  pickup: '#0F7B3F',
  drop: '#C62828',
};

export const sizes = {
  /** Minimum height of anything tappable. */
  touch: 56,
  radius: 16,
  control: 12,
  gap: 16,
  text: 17,
  small: 14,
  title: 26,
  button: 18,
};

/** Weights: 400 body, 500 labels, 600 titles and figures. Nothing heavier. */
export const weight = {
  regular: '400',
  medium: '500',
  semibold: '600',
} satisfies Record<string, TextStyle['fontWeight']>;

/** Figures line up (fares, times, counts). */
export const tabular: TextStyle = { fontVariant: ['tabular-nums'] };

/** Small, neutral lift for cards on the page. */
export const shadow: ViewStyle = {
  shadowColor: '#000000',
  shadowOpacity: 0.05,
  shadowRadius: 8,
  shadowOffset: { width: 0, height: 2 },
  elevation: 1,
};

/** For panels floating over the map. */
export const shadowStrong: ViewStyle = {
  shadowColor: '#000000',
  shadowOpacity: 0.1,
  shadowRadius: 16,
  shadowOffset: { width: 0, height: -2 },
  elevation: 8,
};

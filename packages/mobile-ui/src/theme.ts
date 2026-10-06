/**
 * One place for colours, sizes and shadows, shared by the rider and driver apps.
 * Rules: BIG text, BIG buttons, strong contrast (cheap screens, bright sunlight).
 */
import type { ViewStyle } from 'react-native';

export const colors = {
  primary: '#0F7B3F', // e-rickshaw green
  primaryDark: '#0A5A2D',
  primaryLight: '#E6F4EC',
  accent: '#F5B400', // auto-rickshaw yellow
  accentLight: '#FFF6DB',
  danger: '#D32F2F',
  dangerBg: '#FDECEC',
  warning: '#B26A00',
  warningBg: '#FFF4E0',
  successBg: '#E6F4EC',
  info: '#1E6FD9',
  infoBg: '#E8F1FD',
  text: '#101418',
  muted: '#59616B',
  subtle: '#8B939C',
  border: '#E3E7EB',
  background: '#F2F4F6',
  card: '#FFFFFF',
  white: '#FFFFFF',
  pickup: '#0F7B3F',
  drop: '#D32F2F',
};

export const sizes = {
  /** Minimum height of anything tappable. */
  touch: 60,
  radius: 18,
  gap: 16,
  text: 17,
  small: 14,
  title: 26,
  button: 19,
};

/** Soft card shadow (iOS shadow + Android elevation). */
export const shadow: ViewStyle = {
  shadowColor: '#0B1F14',
  shadowOpacity: 0.08,
  shadowRadius: 14,
  shadowOffset: { width: 0, height: 4 },
  elevation: 3,
};

export const shadowStrong: ViewStyle = {
  shadowColor: '#0B1F14',
  shadowOpacity: 0.16,
  shadowRadius: 20,
  shadowOffset: { width: 0, height: -2 },
  elevation: 12,
};

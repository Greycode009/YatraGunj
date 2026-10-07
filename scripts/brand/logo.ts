/**
 * The Yatragunj logo, drawn as SVG so every icon size comes from one drawing.
 * The mark: an e-rickshaw (side view) under a location pin — "your auto, here".
 *
 * Everything is drawn on a 100 × 100 grid; `scale` positions it on a canvas.
 * Change colours or shapes here, then run `pnpm brand` to regenerate all icons.
 */

export const BRAND = {
  green: '#0F7B3F',
  greenDark: '#0A5A2D',
  greenDeep: '#073D1F',
  yellow: '#F5B400',
  white: '#FFFFFF',
} as const;

export interface MarkColors {
  roof: string;
  body: string;
  wheel: string;
  /** colour behind the vehicle (used to cut gaps between the parts) */
  gap: string;
  light: string;
  pin: string;
}

/** Passenger app: white auto with a yellow roof on green. */
export const PASSENGER: MarkColors = {
  roof: BRAND.yellow,
  body: BRAND.white,
  wheel: BRAND.greenDeep,
  gap: BRAND.green,
  light: BRAND.yellow,
  pin: BRAND.yellow,
};

/** Rider (driver) app: dark-green auto on yellow, so the two icons look different on a phone. */
export const RIDER: MarkColors = {
  roof: BRAND.green,
  body: BRAND.greenDeep,
  wheel: BRAND.greenDeep,
  gap: BRAND.yellow,
  light: BRAND.yellow,
  pin: BRAND.green,
};

/** On a white tile: login screens, admin panel, share page. */
export const ON_WHITE: MarkColors = {
  roof: BRAND.yellow,
  body: BRAND.green,
  wheel: BRAND.greenDeep,
  gap: BRAND.white,
  light: BRAND.yellow,
  pin: BRAND.green,
};

/** Android "themed icon": one colour, the launcher paints it. */
export const MONO: MarkColors = {
  roof: BRAND.white,
  body: BRAND.white,
  wheel: BRAND.white,
  gap: 'transparent',
  light: 'transparent',
  pin: BRAND.white,
};

/** The vehicle + pin on the 100 × 100 grid (no background). */
function markShapes(c: MarkColors): string {
  const gapStroke = c.gap === 'transparent' ? '' : `stroke="${c.gap}" stroke-width="3.5"`;
  return `
    <!-- location pin above the roof -->
    <path d="M50 4 C42.3 4 37 9.6 37 16.6 C37 25 50 34 50 34 C50 34 63 25 63 16.6 C63 9.6 57.7 4 50 4 Z" fill="${c.pin}"/>
    <circle cx="50" cy="16.4" r="4.6" fill="${c.gap === 'transparent' ? 'black' : c.gap}"/>
    <!-- roof (canopy) with a small front visor -->
    <path d="M12 50 C12 41.5 17.5 36 26 36 L70 36 C74 36 77 37.6 79 40.5 L83.5 46 L18 46 C16 46 14.5 47.5 14 50 Z" fill="${c.roof}"/>
    <!-- rear pillar and slanted windscreen -->
    <rect x="14" y="45" width="6" height="16" rx="1.5" fill="${c.body}"/>
    <path d="M73 45 L79.5 45 L88 61 L81 61 Z" fill="${c.body}"/>
    <!-- seat back, seen through the open side -->
    <rect x="34" y="51" width="16" height="10" rx="3" fill="${c.body}" opacity="${c.gap === 'transparent' ? 1 : 0.55}"/>
    <!-- body -->
    <path d="M12 64 C12 61.8 13.8 60 16 60 L80 60 C85.5 60 89.5 63 92.5 68.5 L93 74 C93 76.2 91.2 78 89 78 L16 78 C13.8 78 12 76.2 12 74 Z" fill="${c.body}"/>
    <!-- headlight -->
    <circle cx="88.5" cy="67.5" r="2.6" fill="${c.light}"/>
    <!-- wheels, outlined in the background colour so they look cut out of the body -->
    <circle cx="29" cy="78" r="8.5" fill="${c.wheel}" ${gapStroke}/>
    <circle cx="29" cy="78" r="3" fill="${c.gap === 'transparent' ? 'black' : c.gap}"/>
    <circle cx="77" cy="78" r="8.5" fill="${c.wheel}" ${gapStroke}/>
    <circle cx="77" cy="78" r="3" fill="${c.gap === 'transparent' ? 'black' : c.gap}"/>`;
}

/**
 * The mark on a square canvas.
 * @param size     canvas size in px
 * @param markSize how big the 100-grid mark is drawn (px)
 * @param background fill colour, or null for transparent
 */
export function markSvg(c: MarkColors, size: number, markSize: number, background: string | null): string {
  const offset = (size - markSize) / 2;
  const scale = markSize / 100;
  // One-colour icon: the shapes are white and the "holes" (pin dot, hubs) black,
  // so used as a mask they cut real transparent holes.
  const shapes = markShapes(c);
  const body =
    c.gap === 'transparent'
      ? `<mask id="m">${shapes}</mask><rect width="100" height="100" fill="${BRAND.white}" mask="url(#m)"/>`
      : shapes;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">
  ${background ? `<rect width="${size}" height="${size}" fill="${background}"/>` : ''}
  <g transform="translate(${offset} ${offset}) scale(${scale})">${body}</g>
</svg>`;
}

/** Rounded-square logo for the web (admin favicon, share page, login screens). */
export function badgeSvg(c: MarkColors, background: string): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120">
  <rect width="120" height="120" rx="28" fill="${background}"/>
  <g transform="translate(11.5 17) scale(0.92)">${markShapes(c)}</g>
</svg>`;
}

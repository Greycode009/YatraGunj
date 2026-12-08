/**
 * The admin panel's line icons: one set, 24px grid, 1.5 stroke, colour from the text.
 * Drawn here so the panel needs no icon library.
 */
import type { SVGProps } from 'react';

const PATHS = {
  dashboard: <><rect x="3.5" y="3.5" width="7" height="8" rx="1.5" /><rect x="13.5" y="3.5" width="7" height="5" rx="1.5" /><rect x="3.5" y="14.5" width="7" height="6" rx="1.5" /><rect x="13.5" y="11.5" width="7" height="9" rx="1.5" /></>,
  alert: <><path d="M12 4 2.8 19.5h18.4L12 4Z" strokeLinejoin="round" /><path d="M12 10v4.5" /><path d="M12 17.2v.1" /></>,
  route: <><circle cx="6" cy="6" r="2.5" /><rect x="15.5" y="15.5" width="5" height="5" rx="1" /><path d="M8.5 6H15a3.5 3.5 0 0 1 0 7H9a3.5 3.5 0 0 0 0 7h6.5" /></>,
  people: <><circle cx="9" cy="8" r="3.5" /><path d="M2.5 20c.6-3.6 3.2-5.5 6.5-5.5s5.9 1.9 6.5 5.5" /><path d="M15.5 4.8a3.5 3.5 0 0 1 0 6.4" /><path d="M18 14.8c1.9.7 3.2 2.4 3.5 5.2" /></>,
  rider: <><path d="M4 16V9.5A3.5 3.5 0 0 1 7.5 6h7.2a3 3 0 0 1 2.8 1.9L19.5 13v3" /><path d="M4 16h16" /><path d="M10 6v6h9.3" /><circle cx="7.5" cy="17.5" r="2" /><circle cx="16.5" cy="17.5" r="2" /></>,
  fare: <><path d="M5 3.5h14v17l-2.3-1.5-2.4 1.5-2.3-1.5-2.3 1.5-2.4-1.5L5 20.5v-17Z" strokeLinejoin="round" /><path d="M8.5 8h7" /><path d="M8.5 12h7" /><path d="M8.5 16h4" /></>,
  insights: <><path d="M3.5 20.5h17" /><path d="M5 16l4.5-5 3.5 3 6-7" /><path d="M15 7h4v4" /></>,
  map: <><path d="M9 4.5 3.5 6.5v13l5.5-2 6 2 5.5-2v-13l-5.5 2-6-2Z" strokeLinejoin="round" /><path d="M9 4.5v13" /><path d="M15 6.5v13" /></>,
  support: <><path d="M4.5 5.5h15v10h-8l-4 3.5v-3.5h-3v-10Z" strokeLinejoin="round" /><path d="M8.5 9.5h7" /><path d="M8.5 12.5h4" /></>,
  logout: <><path d="M14 4.5H6.5v15H14" /><path d="M11 12h9.5" /><path d="M17.5 8.5 21 12l-3.5 3.5" /></>,
  search: <><circle cx="11" cy="11" r="6.5" /><path d="m16 16 4.5 4.5" /></>,
  phone: <path d="M5.5 3.5h3l1.5 4.5-2 1.5a11 11 0 0 0 6.5 6.5l1.5-2 4.5 1.5v3a2 2 0 0 1-2 2A16 16 0 0 1 3.5 5.5a2 2 0 0 1 2-2Z" strokeLinejoin="round" />,
  pin: <><path d="M12 21s-6.5-5.6-6.5-11a6.5 6.5 0 0 1 13 0c0 5.4-6.5 11-6.5 11Z" strokeLinejoin="round" /><circle cx="12" cy="10" r="2.3" /></>,
  check: <path d="m5 12.5 4.5 4.5L19 7.5" />,
  close: <><path d="m6 6 12 12" /><path d="M18 6 6 18" /></>,
  chevronRight: <path d="m9.5 6 6 6-6 6" />,
  chevronLeft: <path d="m14.5 6-6 6 6 6" />,
  file: <><path d="M6.5 3.5h7.5l4 4v13h-11.5v-17Z" strokeLinejoin="round" /><path d="M13.5 3.5v4.5h4.5" /></>,
  image: <><rect x="3.5" y="4.5" width="17" height="15" rx="2" /><circle cx="9" cy="10" r="1.8" /><path d="m4 18 5-5 3.5 3.5 3-3 4.5 4.5" /></>,
  star: <path d="m12 3.8 2.5 5.2 5.7.8-4.1 4 1 5.7-5.1-2.7-5.1 2.7 1-5.7-4.1-4 5.7-.8L12 3.8Z" strokeLinejoin="round" />,
  note: <><path d="M5.5 4.5h13v15h-13z" strokeLinejoin="round" /><path d="M8.5 9h7" /><path d="M8.5 12.5h7" /><path d="M8.5 16h4" /></>,
  more: <><circle cx="5.5" cy="12" r="1.3" fill="currentColor" /><circle cx="12" cy="12" r="1.3" fill="currentColor" /><circle cx="18.5" cy="12" r="1.3" fill="currentColor" /></>,
  bolt: <path d="M13 3 5.5 13.5h6L11 21l7.5-10.5h-6L13 3Z" strokeLinejoin="round" />,
} as const;

export type IconName = keyof typeof PATHS;

export function Icon({ name, size = 18, className = '', ...rest }: { name: IconName; size?: number } & SVGProps<SVGSVGElement>) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.5}
      strokeLinecap="round"
      aria-hidden="true"
      className={`shrink-0 ${className}`}
      {...rest}
    >
      {PATHS[name]}
    </svg>
  );
}

/**
 * The route mark, the same as in the apps: green dot = pickup, red square = drop.
 * Stacked next to two lines of text.
 */
export function RouteMark() {
  return (
    <span className="flex w-2.5 shrink-0 flex-col items-center self-stretch py-1.5" aria-hidden="true">
      <span className="h-2 w-2 rounded-full bg-brand" />
      <span className="my-0.5 w-px flex-1 bg-slate-300" />
      <span className="h-2 w-2 rounded-[2px] bg-red-600" />
    </span>
  );
}

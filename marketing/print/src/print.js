// Yatragunj print materials — shared helpers.
//  1. <i class="ico" data-i="pin"></i>  ->  inline SVG icon (24-grid, currentColor)
//  2. URL hash picks a preview mode for render.sh:
//       #png      first page at 150 dpi (zoom 150/96), #png-2 second page
//       #single   one sticker, 1200 px square (sticker.html only)
(function () {
  const f = (d) => `<svg viewBox="0 0 24 24" fill="currentColor" fill-rule="evenodd"><path d="${d}"/></svg>`;
  const s = (inner) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">${inner}</svg>`;
  const ICON = {
    pin: f('M12 2a7 7 0 0 0-7 7c0 5.2 7 13 7 13s7-7.8 7-13a7 7 0 0 0-7-7zm0 9.5A2.5 2.5 0 1 1 12 6.5a2.5 2.5 0 0 1 0 5z'),
    cash: f('M2 6h20v12H2V6zm10 9a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM4.5 8.5v1.5a1.5 1.5 0 0 0 1.5-1.5H4.5zm13.5 0a1.5 1.5 0 0 0 1.5 1.5V8.5H18zM4.5 15.5H6A1.5 1.5 0 0 0 4.5 14v1.5zm15 0V14a1.5 1.5 0 0 0-1.5 1.5h1.5z'),
    shield: f('M12 2 4 5v6c0 5 3.4 9.7 8 11 4.6-1.3 8-6 8-11V5l-8-3zm-1 14-4-4 1.4-1.4L11 13.2l4.6-4.6L17 10l-6 6z'),
    share: f('M18 16a3 3 0 0 0-2.4 1.2l-6.7-3.4a3 3 0 0 0 0-1.6l6.7-3.4A3 3 0 1 0 15 7l-6.7 3.4a3 3 0 1 0 0 3.2L15 17a3 3 0 1 0 3-1z'),
    people: f('M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zm8 0a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM9 13c-3.3 0-7 1.7-7 4v2h14v-2c0-2.3-3.7-4-7-4zm8 0c-.5 0-1 0-1.5.1 1.5.9 2.5 2.2 2.5 3.9v2h4v-2c0-2.2-2.7-4-5-4z'),
    bell: f('M12 22a2 2 0 0 0 2-2h-4a2 2 0 0 0 2 2zm6-6V11a6 6 0 0 0-5-5.9V4a1 1 0 0 0-2 0v1.1A6 6 0 0 0 6 11v5l-2 2v1h16v-1l-2-2z'),
    chart: f('M4 20h16v2H4v-2zm1-9h3v8H5v-8zm5-5h3v13h-3V6zm5 3h3v10h-3V9z'),
    wallet: f('M3 6a2 2 0 0 1 2-2h13v3H5v.01L21 7v13H5a2 2 0 0 1-2-2V6zm14 8a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3z'),
    check: f('m9 16.2-4.2-4.2-1.4 1.4L9 19 21 7l-1.4-1.4L9 16.2z'),
    download: f('M5 20h14v-2H5v2zM19 9h-4V3H9v6H5l7 7 7-7z'),
    phone: f('M7 1h10a2 2 0 0 1 2 2v18a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V3a2 2 0 0 1 2-2zm0 4v14h10V5H7z'),
    idcard: f('M2 4.5h20v15H2v-15zM8 7.5a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5zM3.8 17.2c0-1.9 2.6-3 4.2-3s4.2 1.1 4.2 3v.3H3.8v-.3zM14 9h6v2h-6V9zm0 4h6v2h-6v-2z'),
    book: f('M6 2h12a2 2 0 0 1 2 2v16a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2zm2 4v2h8V6H8zm0 4v2h6v-2H8z'),
    camera: f('M9 3 7.2 5H4a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2h-3.2L15 3H9zm3 15a5 5 0 1 1 0-10 5 5 0 0 1 0 10zm0-2.2a2.8 2.8 0 1 0 0-5.6 2.8 2.8 0 0 0 0 5.6z'),
    power: s('<path d="M12 3v8.5"/><path d="M6.3 6.8a8 8 0 1 0 11.4 0"/>'),
    play: f('M7 3.5v17l13.5-8.5z'),
    stop: f('M5.5 5.5h13v13h-13z'),
    star: f('M12 2.5l2.9 6.1 6.6.8-4.9 4.6 1.3 6.6L12 17.3 6.1 20.6l1.3-6.6L2.5 9.4l6.6-.8z'),
    smile: f('M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zM8.5 8a1.5 1.5 0 1 1 0 3 1.5 1.5 0 0 1 0-3zm7 0a1.5 1.5 0 1 1 0 3 1.5 1.5 0 0 1 0-3zM7 13.5h10a5 5 0 0 1-10 0z'),
    xcircle: f('M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zM8.5 7 12 10.5 15.5 7 17 8.5 13.5 12l3.5 3.5-1.5 1.5-3.5-3.5L8.5 17 7 15.5l3.5-3.5L7 8.5z'),
    clock: f('M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zm-1.2 4h2.2v5.4l4.1 2.5-1.1 1.8-5.2-3.1V6z'),
    nav: f('M12 2 4.5 20.3l.7.7L12 18l6.8 3 .7-.7z'),
    hand: f('M12 21c-3.9 0-7-3.1-7-7v-3.5a1.5 1.5 0 0 1 3 0V12h.5V4.5a1.5 1.5 0 0 1 3 0V11h.5V3.5a1.5 1.5 0 0 1 3 0V11h.5V5a1.5 1.5 0 0 1 3 0v9c0 3.9-3.1 7-6.5 7z'),
    arrow: s('<path d="M4 12h15"/><path d="m13 6 6 6-6 6"/>'),
    tap: f('M9 11.2V5.5a2 2 0 0 1 4 0v4.6l5.2 1.1c1.1.2 1.8 1.2 1.7 2.3l-.6 5.4A2.3 2.3 0 0 1 17 21h-5.6c-.7 0-1.3-.3-1.8-.8l-4.4-4.9 1-1c.5-.5 1.2-.6 1.8-.3l2 1v-3.8zM7.3 7.5a4 4 0 1 1 7.4 0h-1.8a2.3 2.3 0 1 0-3.8 0H7.3z'),
  };
  document.querySelectorAll('i.ico[data-i]').forEach((el) => { el.innerHTML = ICON[el.dataset.i] || ''; });

  const ZOOM_150DPI = 150 / 96;
  const hash = location.hash.slice(1);
  const m = hash.match(/^png(?:-(\d+))?$/);
  if (m) {
    const pages = document.querySelectorAll('.page');
    const p = pages[(Number(m[1]) || 1) - 1];
    document.documentElement.classList.add('png');
    if (p) p.classList.add('show');
    document.body.style.zoom = ZOOM_150DPI;
  }
  if (hash === 'single' && window.SINGLE) window.SINGLE();
})();

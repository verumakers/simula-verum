// Ícones em SVG inline (traço, 24x24), para não depender de fonte externa.

import { svg } from './dom.js';

const wrap = (paths, extra = '') => `
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"
       stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" ${extra}>
    ${paths}
  </svg>`;

export const icons = {
  menu: () => svg(wrap('<path d="M3 6h18M3 12h18M3 18h18" />')),
  close: () => svg(wrap('<path d="M18 6 6 18M6 6l12 12" />')),
  back: () => svg(wrap('<path d="M15 18l-6-6 6-6" />')),
  qrcode: () =>
    svg(
      wrap(`<rect x="3" y="3" width="7" height="7" rx="1.5" />
            <rect x="14" y="3" width="7" height="7" rx="1.5" />
            <rect x="3" y="14" width="7" height="7" rx="1.5" />
            <path d="M14 14h3v3h-3zM20 14h1M14 20h3M20 17v4" />`),
    ),
  home: () => svg(wrap('<path d="M3 10.5 12 3l9 7.5" /><path d="M5 9.5V21h14V9.5" />')),
  logout: () => svg(wrap('<path d="M15 17l5-5-5-5" /><path d="M20 12H9" /><path d="M13 3H5v18h8" />')),
  edit: () =>
    svg(
      wrap(`<path d="M12 20h9" />
            <path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4z" />`),
    ),
  plus: () => svg(wrap('<path d="M12 5v14M5 12h14" />')),
  trash: () =>
    svg(
      wrap(`<path d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6" />
            <path d="M10 11v6M14 11v6" />`),
    ),
  globe: () =>
    svg(
      wrap(`<circle cx="12" cy="12" r="9" />
            <path d="M3 12h18" />
            <path d="M12 3a15 15 0 0 1 0 18a15 15 0 0 1 0-18" />`),
    ),
  bell: () =>
    svg(
      wrap(`<path d="M18 8a6 6 0 1 0-12 0c0 7-3 8-3 8h18s-3-1-3-8" />
            <path d="M13.7 21a2 2 0 0 1-3.4 0" />`),
    ),
  palette: () =>
    svg(
      wrap(`<path d="M12 21a9 9 0 1 1 9-9c0 1.7-1.3 3-3 3h-1.5a2.5 2.5 0 0 0-1.8 4.2A1.9 1.9 0 0 1 12 21z" />
            <circle cx="7.5" cy="12" r="1" fill="currentColor" />
            <circle cx="10" cy="8" r="1" fill="currentColor" />
            <circle cx="14.5" cy="8" r="1" fill="currentColor" />`),
    ),
  key: () =>
    svg(
      wrap(`<circle cx="8" cy="15" r="4" />
            <path d="M10.8 12.2 21 2m-4 4 2.5 2.5M14 9l2.5 2.5" />`),
    ),
  users: () =>
    svg(
      wrap(`<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
            <circle cx="9" cy="7" r="4" />
            <path d="M22 21v-2a4 4 0 0 0-3-3.9" /><path d="M16 3.1a4 4 0 0 1 0 7.8" />`),
    ),
  shuffle: () =>
    svg(
      wrap(`<path d="M16 3h5v5" /><path d="M4 20 21 3" />
            <path d="M21 16v5h-5" /><path d="M15 15l6 6" /><path d="M4 4l5 5" />`),
    ),
  lock: () =>
    svg(
      wrap(`<rect x="4" y="10" width="16" height="11" rx="2" />
            <path d="M8 10V7a4 4 0 0 1 8 0v3" />`),
    ),
  check: () => svg(wrap('<path d="M4 12.5 9 17.5 20 6.5" />')),
  image: () =>
    svg(
      wrap(`<rect x="3" y="4" width="18" height="16" rx="2" />
            <circle cx="8.5" cy="9.5" r="1.5" /><path d="M21 16l-5-5-11 9" />`),
    ),
};

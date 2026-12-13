// Contact badges.
//
// Hand-rolled rather than shields.io: one less external host that can fail,
// and the styling matches everything else.
//
// Each badge is its own file. A single combined strip would have to sit inside
// one <a>, which would send every badge to whichever link was chosen.

import { color, emerald, textWidth } from '../lib/tokens.mjs';
import { doc, text, n, panel } from '../lib/svg.mjs';

/** Monochrome glyphs, drawn rather than fetched. */
const ICONS = {
  linkedin: (x, y, c) =>
    `<g fill="${c}" transform="translate(${n(x)},${n(y)}) scale(0.05)"><path d="M100.28 448H7.4V148.9h92.88zM53.79 108.1C24.09 108.1 0 83.5 0 53.8a53.79 53.79 0 0 1 107.58 0c0 29.7-24.1 54.3-53.79 54.3zM447.9 448h-92.68V302.4c0-34.7-.7-79.2-48.29-79.2-48.29 0-55.69 37.7-55.69 76.7V448h-92.78V148.9h89.08v40.8h1.3c12.4-23.5 42.69-48.3 87.88-48.3 94 0 111.28 61.9 111.28 142.3V448z"/></g>`,
  mail: (x, y, c) =>
    `<g fill="none" stroke="${c}" stroke-width="1.7" transform="translate(${n(x)},${n(y)})"><rect x="0" y="0" width="21" height="16" rx="2.5"/><path d="M1 1.4 10.5 9.4 20 1.4"/></g>`,
};

const SIZE = 13;
const H = 44;
const PAD_X = 14;
const ICON_W = 31;

export function badge({ icon, label, title }) {
  const w = Math.ceil(textWidth(label, SIZE) + PAD_X * 2 + ICON_W);
  const body = `<g transform="translate(0 3)">
  ${panel(w, H, { fill: color.bg, stroke: emerald[800], r: 7 })}
  ${ICONS[icon](PAD_X, (H - (icon === 'mail' ? 16 : 22.4)) / 2, emerald[300])}
  ${text(label, { x: PAD_X + ICON_W, y: H / 2 + SIZE * 0.36, size: SIZE, fill: emerald[200] })}
</g>`;

  return doc({ width: w, height: H + 6, title, body });
}

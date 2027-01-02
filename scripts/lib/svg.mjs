// Small SVG authoring helpers. No dependencies. Everything here emits plain
// strings, because the output has to survive being loaded through <img> on
// GitHub, where no script ever runs.

import { font } from './tokens.mjs';

/** Escape text for use inside an XML node or attribute. */
export function esc(s) {
  return String(s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

/** Round to 2dp so generated files stay byte-stable between builds. */
export const n = (v) => Math.round(v * 100) / 100;

/** Wrap a document. `title` names the file when it is opened on its own. */
export function doc({ width, height, title, defs = '', style = '', body }) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img" aria-label="${esc(title)}" font-family="${font}">
<title>${esc(title)}</title>
<defs>${defs}</defs>
<style>${style}</style>
${body}
</svg>
`;
}

export function text(s, { x, y, size = 13, fill, anchor = 'start', weight, spacing, cls } = {}) {
  const a = [
    `x="${n(x)}"`,
    `y="${n(y)}"`,
    `font-size="${size}"`,
    fill ? `fill="${fill}"` : '',
    anchor !== 'start' ? `text-anchor="${anchor}"` : '',
    weight ? `font-weight="${weight}"` : '',
    spacing ? `letter-spacing="${spacing}"` : '',
    cls ? `class="${cls}"` : '',
  ].filter(Boolean).join(' ');
  return `<text ${a}>${esc(s)}</text>`;
}

/**
 * Width of `s` in a proportional system font. Advances are Helvetica's, plus a
 * margin, because SF, Segoe UI and Roboto all differ by a few percent.
 */
export function proseWidth(s, size) {
  const em = (c) =>
    /[iljI.,'’|!:;]/.test(c) ? 0.25 : /[ftr\-() ]/.test(c) ? 0.31 : /[mwMW%]/.test(c) ? 0.86
      : /[A-Z]/.test(c) ? 0.69 : 0.54;
  return [...String(s)].reduce((sum, c) => sum + em(c), 0) * size * 1.04;
}

/**
 * Break text into lines that fit `width`. Lines come out balanced: the column
 * shrinks for as long as the text still needs the same number of lines, so no
 * description ends in a single stray word.
 */
export function wrap(s, size, width) {
  const fill = (limit) => {
    const lines = [''];
    // A number and its unit stay on one line.
    for (const word of String(s).replace(/(\d) (?=[kMG]W)/g, '$1\u00a0').split(' ')) {
      const last = lines[lines.length - 1];
      const next = last ? `${last} ${word}` : word;
      if (last && proseWidth(next, size) > limit) lines.push(word);
      else lines[lines.length - 1] = next;
    }
    return lines;
  };
  const count = fill(width).length;
  let best = width;
  while (best > width * 0.6 && fill(best - 4).length === count) best -= 4;
  return fill(best);
}

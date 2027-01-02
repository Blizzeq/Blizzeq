// Project cards. A picture, the name, one or two lines of text, nothing else.
//
// There is no panel behind a card. The text sits on the GitHub page itself and
// takes the colours of the page's theme from a media query inside the file.

import { display, page } from '../lib/tokens.mjs';
import { doc, esc, n, proseWidth, text, wrap } from '../lib/svg.mjs';

// `picture` names the embedded copy made by pictures.py. `beside` is where the
// text starts when it stands next to the picture instead of under it.
export const layouts = {
  // The first project, across the whole column.
  lead: { width: 846, ratio: 9 / 16, picture: 'lead', name: 24, text: 16, gap: 20, bottom: 34 },
  leadMiddle: { width: 600, ratio: 9 / 16, picture: 'lead', name: 20, text: 15, gap: 17, bottom: 28 },
  // One of two in a row, 49% of an 846 px column. Also full width on a tablet.
  card: { width: 415, ratio: 10 / 16, picture: 'card', name: 17, text: 14, gap: 14, bottom: 30 },
  // A phone, or one of two in a row on a small laptop.
  small: { width: 300, ratio: 10 / 16, picture: 'small', name: 16, text: 13.5, gap: 13, bottom: 26 },
  // The last project when it has no neighbour.
  row: { width: 846, ratio: 10 / 16, picture: 'card', frame: 415, beside: 431, name: 17, text: 14, bottom: 20 },
  rowMiddle: { width: 600, ratio: 10 / 16, picture: 'small', frame: 294, beside: 306, name: 16, text: 13.5, bottom: 18 },
};

const RADIUS = 8;
const lineHeight = (layout) => Math.round(layout.text * 1.45);
const textWidth = (layout) => layout.width - (layout.beside ?? 0);
const action = (project) => (project.live ? 'Live' : 'Code');

// The outline has the colour of the page, so it is invisible until a browser
// draws the card for the wrong theme. Safari does that when the GitHub theme is
// set by hand against the system one. Then it keeps the text readable.
const paint = ({ back, text: ink, muted, accent, frame, frameOpacity }) =>
  `text{stroke:${back}}.name{fill:${ink}}.text,.code{fill:${muted}}.live{fill:${accent}}.frame{stroke:${frame};stroke-opacity:${frameOpacity}}`;
const style = `text{paint-order:stroke;stroke-width:3px;stroke-linejoin:round}.light{display:none}
${paint(page.dark)}
@media (prefers-color-scheme: light){.dark{display:none}.light{display:inline}${paint(page.light)}}`;

/** `pictures` holds one base64 WebP, or one for the dark and one for the light page. */
export function projectCard(project, variant, pictures) {
  const layout = layouts[variant];
  const { width, beside } = layout;
  const frame = layout.frame ?? width;
  const pictureHeight = Math.round(frame * layout.ratio);
  const lines = wrap(project.text, layout.text, textWidth(layout));
  const x = beside ?? 0;
  const nameY = beside ? 24 : pictureHeight + layout.gap + Math.round(layout.name * 0.74);
  const textY = nameY + lineHeight(layout) + Math.round(layout.name * 0.18);
  const textEnd = textY + (lines.length - 1) * lineHeight(layout);
  const height = (beside ? pictureHeight : textEnd) + layout.bottom;
  const images = pictures.map((data, i) => `<image${pictures.length > 1 ? ` class="${['dark', 'light'][i]}"` : ''} width="${frame}" height="${pictureHeight}" preserveAspectRatio="none" clip-path="url(#frame)" href="data:image/webp;base64,${data}"/>`);
  return doc({
    width, height, title: `${project.name}. ${project.text}`, style,
    defs: `<clipPath id="frame"><rect width="${frame}" height="${pictureHeight}" rx="${RADIUS}"/></clipPath>`,
    body: `${images.join('\n')}
<rect class="frame" x=".5" y=".5" width="${frame - 1}" height="${pictureHeight - 1}" rx="${RADIUS - 0.5}" fill="none"/>
<g font-family="${display}">
  <text x="${x}" y="${nameY}"><tspan class="name" font-size="${layout.name}" font-weight="600" letter-spacing="${n(layout.name * -0.012)}">${esc(project.name)}</tspan><tspan class="${action(project).toLowerCase()}" dx="${Math.round(layout.name * 0.55)}" font-size="${layout.text}" font-weight="500">${action(project)}</tspan></text>
  ${lines.map((line, i) => text(line, { x, y: textY + i * lineHeight(layout), size: layout.text, cls: 'text' })).join('\n  ')}
</g>`,
  });
}

/** What is wrong with the length of a name or a description, if anything. */
export function fits(project) {
  for (const layout of [layouts.card, layouts.small]) {
    const room = textWidth(layout);
    if (proseWidth(`${project.name}  ${action(project)}`, layout.name) > room) return '"name" is too long for a card';
    if (wrap(project.text, layout.text, room).length > 2) return '"text" is longer than two lines on a card, shorten it to about 80 characters';
  }
  return undefined;
}

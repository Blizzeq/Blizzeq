import { color, display, emerald } from '../lib/tokens.mjs';
import { doc, panel, text } from '../lib/svg.mjs';
import { yearsSince } from '../lib/github.mjs';

const layouts = {
  desktop: { width: 840, height: 106, columns: 4, rowHeight: 106 },
  narrow: { width: 344, height: 206, columns: 2, rowHeight: 100 },
};

export function stats(data, variant = 'desktop') {
  const layout = layouts[variant];
  if (!layout) throw new Error(`Unknown stats layout: ${variant}`);
  const { width, height, columns, rowHeight } = layout;
  const narrow = variant === 'narrow';
  const since = new Intl.DateTimeFormat('en-US', {
    month: 'long', year: 'numeric', timeZone: 'UTC',
  }).format(new Date(data.createdAt));
  const tiles = [
    [data.contributions.toLocaleString('en-US'), 'Contributions', '12 mo, incl. private'],
    [data.activeRepos, 'Repos contributed to', 'Public · 12 mo of commits'],
    [data.publicRepos, 'Public repos owned', 'Excluding forks'],
    [yearsSince(data.createdAt), 'Years on GitHub', `Since ${since}`],
  ];
  const title = tiles.map(([value, label, sub]) => `${value} ${label} (${sub})`).join(', ');
  const cells = tiles.map(([value, label, sub], i) => {
    const x = (i % columns) * (width / columns) + (narrow ? 10 : 15);
    const y = Math.floor(i / columns) * rowHeight + 40;
    return `
    ${text(value, { x, y, size: 32, fill: emerald[300], weight: 650, spacing: -1 })}
    ${text(label, { x, y: y + 23, size: narrow ? 14 : 16, weight: 550 })}
    ${text(sub, { x, y: y + 42, size: narrow ? 12.5 : 14, fill: color.secondary })}`;
  }).join('');
  const body = `${panel(width, height, { fill: color.bg, stroke: color.bg })}
<g font-family="${display}">${cells}</g>`;
  return doc({ width, height, title, body });
}

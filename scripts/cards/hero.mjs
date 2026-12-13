import { color, display, emerald, ADVANCE } from '../lib/tokens.mjs';
import { doc, esc, n, panel, text } from '../lib/svg.mjs';

const layouts = {
  desktop: { width: 840, height: 278, pad: 32, chartX: 396, chartY: 42 },
  narrow: { width: 344, height: 354, pad: 20, chartX: 20, chartY: 151 },
};

function price(value) {
  return value.toFixed(2).replace('-', '−');
}

export function hero({ identity, market }, variant = 'desktop', animated = true) {
  const layout = layouts[variant];
  if (!layout) throw new Error(`Unknown hero layout: ${variant}`);
  const { width, height, pad, chartX, chartY } = layout;
  const narrow = variant === 'narrow';
  const { name, role, location } = identity;
  const { prices, times, zone, unit, date, timeZone, source, license } = market;
  const day = new Intl.DateTimeFormat('en-GB', {
    day: '2-digit', month: 'short', year: 'numeric', timeZone: 'UTC',
  }).format(new Date(date));
  const low = Math.min(...prices);
  const high = Math.max(...prices);
  const lowIndex = prices.indexOf(low);
  const highIndex = prices.indexOf(high);
  const title = `${name} · ${role} | ${zone} day-ahead, ${day}, ${timeZone}. Low ${price(low)} ${unit} at ${times[lowIndex]}, high ${price(high)} ${unit} at ${times[highIndex]}.`;

  const chartWidth = width - chartX - pad;
  const step = (chartWidth - 16) / prices.length;
  const x = (i) => n(8 + step * i);
  const top = Math.max(0, high);
  const range = top - Math.min(0, low);
  const y = (value) => n(60 + (range === 0 ? 0.5 : (top - value) / range) * (narrow ? 81 : 94));
  const zero = y(0);
  // Keep every quarter-hour at its quoted price until the next boundary.
  const line = `M${x(0)} ${y(prices[0])}` +
    prices.map((v, i) => `${i ? `V${y(v)}` : ''}H${x(i + 1)}`).join('');
  const ticks = ['00', '06', '12', '18', '24'].map(label => {
    const i = label === '24' ? prices.length : times.findIndex(t => t.startsWith(`${label}:00`));
    return `<path d="M${x(i)} 51V${y(Math.min(low, 0)) + 6}" stroke="${color.grid}" stroke-dasharray="1 3"/>
    ${text(label, { x: x(i), y: narrow ? 164 : 178, size: 13, anchor: 'middle', fill: color.secondary })}`;
  }).join('\n  ');
  const lowLabel = `${times[lowIndex]} low`;
  const highLabel = `${times[highIndex]} high`;
  const chars = lowLabel.length + highLabel.length + price(low).length + price(high).length + 2;
  const size = Math.min(14, Math.floor((chartWidth - 14) / (chars * ADVANCE)));
  const lowColor = low < 0 ? color.negative : emerald[300];
  const highColor = high < 0 ? color.negative : emerald[300];

  const defs = `
<linearGradient id="back" x2="1" y2=".3">
  <stop stop-color="${color.chartStart}"/><stop offset="1" stop-color="${color.chartEnd}"/>
</linearGradient>
<linearGradient id="area" x2="0" y2="1">
  <stop stop-color="${emerald[400]}" stop-opacity=".45"/><stop offset="1" stop-color="${emerald[400]}" stop-opacity=".02"/>
</linearGradient>
<clipPath id="negative"><rect y="${zero}" width="${chartWidth}" height="110"/></clipPath>
<path id="prices" d="${line}"/>`;
  const sweep = animated ? `
<linearGradient id="scan">
  <stop stop-color="white" stop-opacity="0"/><stop offset=".85" stop-color="white"/><stop offset="1" stop-color="white" stop-opacity="0"/>
</linearGradient>
<mask id="beam" maskUnits="userSpaceOnUse" x="0" y="45" width="${chartWidth}" height="130">
  <rect class="sweep" x="-90" y="45" width="90" height="130" fill="url(#scan)"/>
</mask>` : '';
  const style = animated ? `
@media (prefers-reduced-motion: no-preference) {
  .sweep { animation: pass 3.8s ease-in-out }
  @keyframes pass { to { transform: translateX(${chartWidth + 90}px) } }
}` : '';
  const lines = narrow ? [name] : name.split(' ');
  const heading = lines.map((part, i) => {
    const dot = i === lines.length - 1 ? `<tspan fill="${emerald[300]}">.</tspan>` : '';
    return `<text x="${pad}" y="${narrow ? 51 : 94 + i * 60}" fill="${color.text}" font-size="${narrow ? 36 : 64}" font-weight="700" letter-spacing="-.035em">${esc(part)}${dot}</text>`;
  }).join('');
  const separator = narrow ? 'M20 121H324' : 'M368 32V246';
  const body = `
${panel(width, height, { fill: 'url(#back)', stroke: color.grid, r: 13 })}
<g font-family="${display}">
  ${heading}
  ${text(role, { x: pad, y: narrow ? 80 : 194, size: narrow ? 17 : 19, weight: 500, fill: emerald[200] })}
  ${text(location, { x: pad, y: narrow ? 103 : 221, size: 15, fill: color.secondary })}
</g>
<path d="${separator}" stroke="${color.grid}"/>
<g transform="translate(${chartX} ${chartY})">
  ${text(`${zone} day-ahead · ${unit}`, { x: 0, y: 0, size: 14 })}
  ${text(day, { x: chartWidth, y: 0, size: 14, anchor: 'end' })}
  ${text(lowLabel, { x: 0, y: 30, size, fill: color.secondary })}
  ${text(price(low), { x: (lowLabel.length + 1) * size * ADVANCE, y: 30, size, fill: lowColor, weight: 700 })}
  ${text(highLabel, { x: chartWidth - (price(high).length + 1) * size * ADVANCE, y: 30, size, anchor: 'end', fill: color.secondary })}
  ${text(price(high), { x: chartWidth, y: 30, size, anchor: 'end', fill: highColor, weight: 700 })}
  ${ticks}
  <path d="${line}V${zero}H${x(0)}Z" fill="url(#area)"/>
  <path d="M${x(0)} ${zero}H${x(prices.length)}" stroke="${color.secondary}" stroke-opacity=".72"/>
  ${text('0', { x: x(0) + 4, y: zero - 5, size: 12, fill: color.secondary })}
  <g fill="none" stroke-width="2.4" stroke-linejoin="round">
    <use href="#prices" stroke="${emerald[300]}"/>
    <use href="#prices" stroke="${color.negative}" clip-path="url(#negative)"/>${animated ? `
    <use href="#prices" stroke="white" stroke-width="3.4" mask="url(#beam)"/>` : ''}
  </g>
  <circle cx="${x(lowIndex + .5)}" cy="${y(low)}" r="3.5" fill="${lowColor}"/>
  <circle cx="${x(highIndex + .5)}" cy="${y(high)}" r="8" fill="none" stroke="${highColor}"/>
  <circle cx="${x(highIndex + .5)}" cy="${y(high)}" r="3.5" fill="${highColor}"/>
  <g font-family="${display}">
    ${text(`${timeZone} · ${source} · ${license}`, { x: 0, y: narrow ? 188 : 206, size: narrow ? 12 : 13, fill: color.secondary })}
  </g>
</g>`;
  return doc({ width, height, title, defs: defs + sweep, style, body });
}

// Design tokens. Every generated SVG takes its colours and fonts from here.

// The header is a dark panel in both GitHub themes.
export const color = {
  text: '#e6edf3',
  secondary: '#b3c3cc',
  negative: '#ffca98',
  chartStart: '#0e1c21',
  chartEnd: '#0c2323',
  grid: '#41655c',
};

export const emerald = {
  200: '#a7f3d0',
  300: '#6ee7b7',
  400: '#34d399',
  700: '#047857',
};

// Text drawn straight on the GitHub page, in the page's own colours.
export const page = {
  dark: { back: '#0d1117', text: '#f0f6fc', muted: '#9198a1', accent: emerald[300], frame: '#ffffff', frameOpacity: 0.14 },
  light: { back: '#ffffff', text: '#1f2328', muted: '#59636e', accent: emerald[700], frame: '#1f2328', frameOpacity: 0.16 },
};

// Fixed-width numerals keep the market readouts aligned without web fonts.
export const font =
  "ui-monospace,SFMono-Regular,Menlo,Consolas,'Liberation Mono','DejaVu Sans Mono',monospace";

// Match the native GitHub typography for headings and prose.
export const display =
  "system-ui,-apple-system,'Segoe UI',Roboto,'Helvetica Neue',Arial,sans-serif";

// Widest common monospace advance ratio. Consolas (Windows) is narrower at
// ~0.55, so text placed with this value never collides.
export const ADVANCE = 0.6;

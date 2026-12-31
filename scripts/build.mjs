#!/usr/bin/env node
// Generates every image the profile README uses.
//
// Nothing here talks to a third-party image service at render time: the README
// only ever points at files committed in this repo, so it cannot break because
// somebody else's deployment went down. That is the whole reason this exists —
// the previous README lost its project cards and stats card to a 503 from a
// public github-readme-stats instance.

import { readFile, writeFile, mkdir, readdir, rm } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

import { hero } from './cards/hero.mjs';
import { stats as statsCard } from './cards/stats.mjs';
import { badge } from './cards/contact.mjs';
import { fetchAll } from './lib/github.mjs';
import { fetchMarket } from './lib/market.mjs';
import { esc } from './lib/svg.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const assets = join(root, 'assets');
const cachePath = join(root, 'data', 'github-cache.json');

const profile = JSON.parse(await readFile(join(root, 'data', 'profile.json'), 'utf8'));
// Validate the delivery day before writing anything. On failure Actions
// keeps the last published chart with its original date and reports the error.
profile.market = await fetchMarket(profile.market);
console.log(`· PL day-ahead: ${profile.market.date}, ${profile.market.prices.length} quarters`);

async function loadStats() {
  try {
    const data = await fetchAll();
    await writeFile(cachePath, `${JSON.stringify(data, null, 2)}\n`);
    console.log('· github: fetched live');
    return data;
  } catch (err) {
    if (existsSync(cachePath)) {
      console.warn(`· github: ${err.message}\n  falling back to committed cache`);
      return JSON.parse(await readFile(cachePath, 'utf8'));
    }
    throw new Error(`No GitHub data and no cache to fall back on: ${err.message}`);
  }
}

const written = [];
async function emit(name, svg) {
  await writeFile(join(assets, name), svg);
  written.push({ name, bytes: svg.length, hash: createHash('sha256').update(svg).digest('hex').slice(0, 8) });
}

/**
 * Stamp every asset URL with a hash of that asset's own bytes.
 *
 * GitHub serves README images through its camo proxy, which caches by URL.
 * These URLs are stable filenames, so a regenerated asset can keep rendering
 * the *old* picture long after the new bytes are committed — the fix is on
 * GitHub, the reader still sees the bug. That is not hypothetical: it is how
 * the cursor timing fix landed, verified correct in the file and in a browser,
 * and still wrong on the profile page.
 *
 * A content hash gives changed assets a new URL, so camo has to fetch them,
 * while assets that did not change keep their URL and their cache entry. The
 * build stays deterministic, so this adds no churn on its own.
 */
function stamp(markup) {
  const hashes = new Map(written.map((w) => [w.name, w.hash]));
  return markup.replace(/(?:src|srcset)="((?:\.\.\/)?assets\/)([\w.-]+\.svg)"/g, (whole, dir, file) => {
    const hash = hashes.get(file);
    return hash ? whole.replace(`${dir}${file}`, `${dir}${file}?v=${hash}`) : whole;
  });
}

await mkdir(assets, { recursive: true });
const data = await loadStats();

await emit('hero.svg', hero(profile));
await emit('hero-narrow.svg', hero(profile, 'narrow'));
await emit('hero-static.svg', hero(profile, 'desktop', false));
await emit('hero-narrow-static.svg', hero(profile, 'narrow', false));

await emit('stats.svg', statsCard(data));
await emit('stats-narrow.svg', statsCard(data, 'narrow'));

const { linkedin, linkedinLabel, email } = profile.identity;
const contacts = [
  { file: 'contact-linkedin.svg', icon: 'linkedin', label: linkedinLabel, title: 'LinkedIn', href: `https://www.linkedin.com/in/${linkedin}/` },
  { file: 'contact-email.svg', icon: 'mail', label: email, title: 'Email', href: `mailto:${email}` },
];
for (const c of contacts) await emit(c.file, badge(c));

// The README is generated too, so the card files, links and group headings can
// never drift from data/profile.json — editing that one file is the whole
// maintenance story.
await writeFile(join(root, 'README.md'), stamp(readme()));

// A review page mirroring the README layout, so what gets checked locally is
// what ships. Regenerated on every build so it cannot go stale.
await writeFile(join(root, 'scripts', 'preview.html'), previewPage());

// Drop assets this build no longer produces, so renaming or removing a project
// cannot leave an orphan file behind that the README quietly stops using.
const keep = new Set(written.map((w) => w.name));
for (const file of await readdir(assets)) {
  if (file.endsWith('.svg') && !keep.has(file)) {
    await rm(join(assets, file));
    console.log(`· removed stale asset: ${file}`);
  }
}

for (const { name, bytes } of written) {
  console.log(`  ${name.padEnd(40)} ${(bytes / 1024).toFixed(1)} kB`);
}
const total = written.reduce((s, w) => s + w.bytes, 0);
console.log(`\n${written.length} assets · ${(total / 1024).toFixed(0)} kB total`);

function readme() {
  // GitHub adds its profile sidebar at 768px, narrowing the README again.
  const narrow = ['(max-width: 680px)', '(min-width: 768px) and (max-width: 1020px)'];
  const source = (media, name) => `<source media="${media}" srcset="assets/${name}.svg" />`;
  function picture(name, alt) {
    // An SVG in an img does not always inherit the page's motion preference.
    const reduce = '(prefers-reduced-motion: reduce)';
    const still = name === 'hero'
      ? source(narrow.map(q => `${q} and ${reduce}`).join(', '), 'hero-narrow-static') + source(reduce, 'hero-static')
      : '';
    return `<picture>${still}${source(narrow.join(', '), `${name}-narrow`)}<img src="assets/${name}.svg" width="100%" alt="${esc(alt)}" /></picture>`;
  }
  const { identity, market, about, stack } = profile;
  const { zone, date, timeZone, unit, license, licenseUrl, sourceUrl } = market;
  const heroAlt = `${identity.name} · ${identity.role}. ${zone} day-ahead prices on ${date} (${timeZone}, ${unit}). Low ${Math.min(...market.prices).toFixed(2)}, high ${Math.max(...market.prices).toFixed(2)}.`;
  return `  <p>${picture('hero', heroAlt)}<br />
  <sub>15-minute prices via <a href="${esc(sourceUrl)}">SMARD.de</a> · <a href="${esc(licenseUrl)}">${esc(license)}</a></sub></p>

<h2>About</h2>

<p>${esc(about)}</p>

<p><strong>Stack</strong> &nbsp; ${stack.map(esc).join(' · ')}</p>

<h2>GitHub Activity</h2>

<p>${picture('stats', 'Contributions including private activity, public repositories contributed to, public non-fork repositories owned, and years on GitHub')}</p>

<h2>Contact</h2>

<p>${contacts.map((c) => `<a href="${esc(c.href)}"><img src="assets/${c.file}" alt="${esc(c.label)}" /></a>`).join('\n')}</p>
`;
}

function previewPage() {
  const content = readme().replaceAll('"assets/', '"../assets/');
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><title>GitHub profile preview</title>
<meta name="viewport" content="width=device-width, initial-scale=1">
<style>
  body{margin:0;font:16px/1.5 -apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;background:#222832}
  article{margin:20px auto;max-width:846px;padding:24px;background:#0d1117;color:#f0f6fc;
          --border:#30363d;--link:#4493f8;border:1px solid var(--border);border-radius:8px}
  .light{background:#fff;color:#1f2328;--border:#d1d9e0;--link:#0969da}
  h2{font-size:20px;font-weight:600;line-height:1.25;padding-bottom:.3em;margin:24px 0 16px;border-bottom:1px solid var(--border)}
  p{margin:0 0 16px}
  p:last-child{margin:0}
  a{color:var(--link)}
  img{max-width:100%;vertical-align:middle}
  sub{font-size:75%}
  @media(max-width:767px){article{margin:16px 23.5px}}
  @media(min-width:768px){article{width:calc(75% - 180px)}}
</style></head><body>
<article>${content}</article>
<article class="light">${content}</article>
</body></html>
`;
}

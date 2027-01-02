#!/usr/bin/env node
// Generates the profile README and every image it uses.
//
// The README only points at files committed in this repository, so it cannot
// break because somebody else's image service went down.

import { readFile, writeFile, mkdir, readdir, rm, appendFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';

import { hero } from './cards/hero.mjs';
import { projectCard, layouts } from './cards/project.mjs';
import { fetchMarket, daysOld } from './lib/market.mjs';
import { pictureFiles, readyProjects, slug } from './lib/projects.mjs';
import { esc } from './lib/svg.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const assets = join(root, 'assets');
const data = (...path) => join(root, 'data', ...path);
const readJson = async (path) => JSON.parse(await readFile(path, 'utf8'));

const profile = await readJson(data('profile.json'));
const projects = readyProjects(await readJson(data('projects.json')), data('shots'));
// Crops and shrinks the screenshots. Does nothing when none of them changed.
execFileSync('python3', [join(root, 'scripts', 'pictures.py')], { stdio: 'inherit' });

const market = { ...profile.market, ...await loadMarket() };
console.log(`· PL day-ahead: ${market.date}, ${market.prices.length} quarters`);

/** The price source may be late or down. Neither may keep a project off the page. */
async function loadMarket() {
  const cache = data('market-cache.json');
  let day;
  try {
    day = await fetchMarket(profile.market);
    await writeFile(cache, `${JSON.stringify(day)}\n`);
  } catch (err) {
    console.warn(`· market: ${err.message}\n  using the last published day`);
    day = await readJson(cache);
  }
  // The workflow publishes first and fails afterwards, so a dead source is noticed.
  if (daysOld(day.date) > 3 && process.env.GITHUB_OUTPUT) await appendFile(process.env.GITHUB_OUTPUT, 'stale=true\n');
  return day;
}

const written = new Set();
async function emit(name, svg) {
  await writeFile(join(assets, name), svg);
  written.add(name);
  console.log(`  ${name.padEnd(44)} ${(Buffer.byteLength(svg) / 1024).toFixed(1)} kB`);
}

await mkdir(assets, { recursive: true });
for (const [name, variant] of [['hero', 'desktop'], ['hero-middle', 'middle'], ['hero-narrow', 'narrow']]) {
  await emit(`${name}.svg`, hero({ ...profile, market }, variant));
  await emit(`${name}-static.svg`, hero({ ...profile, market }, variant, false));
}

// The order in data/projects.json is the order on the page. The first project
// takes the whole column, the rest go two in a row. A last one without a
// neighbour has its text next to the picture, so the page never ends in a hole.
const [lead, ...rest] = projects;
const closing = rest.length % 2 ? rest.pop() : undefined;
const variants = new Map([
  [lead, ['lead', 'leadMiddle', 'card', 'small']],
  ...rest.map((p) => [p, ['card', 'small']]),
  ...(closing ? [[closing, ['row', 'rowMiddle', 'card', 'small']]] : []),
]);
for (const [project, names] of variants) {
  for (const variant of names) {
    const pictures = await Promise.all(pictureFiles(project, layouts[variant].picture).map((file) =>
      readFile(data('pictures', file), 'base64')));
    await emit(`${slug(project)}-${variant}.svg`, projectCard(project, variant, pictures));
  }
}
await emit('gap.svg', '<svg xmlns="http://www.w3.org/2000/svg" width="16" height="1"/>\n');

await writeFile(join(root, 'README.md'), readme());
await writeFile(join(root, 'scripts', 'preview.html'), previewPage());

// Drop what this build no longer produces, so a renamed or removed project
// leaves nothing behind. Everything in assets/ is generated.
for (const file of await readdir(assets)) {
  if (!written.has(file)) {
    await rm(join(assets, file));
    console.log(`· removed stale asset: ${file}`);
  }
}

function readme() {
  const { identity, about, stack, openSource } = profile;
  const github = `https://github.com/${identity.github}`;
  const a = (href, inside) => `<a href="${esc(href)}">${inside}</a>`;

  // Window widths by how wide GitHub makes the README column in them. At 768 px
  // the profile sidebar appears and the column shrinks again.
  const phone = '(max-width: 480px)';                                                         // 280 to 400 px
  const tablet = '(min-width: 481px) and (max-width: 599px), (min-width: 768px) and (max-width: 899px)'; // 400 to 530 px
  const laptop = '(min-width: 600px) and (max-width: 767px), (min-width: 900px) and (max-width: 1180px)'; // 520 to 750 px

  // Sources depend on width only. GitHub rewrites any source that also asks for
  // the colour scheme, and then a phone can get the picture meant for a desktop.
  const picture = (sources, [file, width], alt) => `<picture>${sources.map(([media, name, w]) =>
    `<source media="${media}" srcset="assets/${name}.svg" width="${w}" />`).join('')}<img src="assets/${file}.svg" width="${width}" align="top" alt="${esc(alt)}" /></picture>`;

  const { prices, date, timeZone, unit, zone } = market;
  const heroAlt = `${identity.name}, ${identity.role}, ${identity.location}. ${zone} day-ahead power prices on ${date}, from ${Math.min(...prices).toFixed(2)} to ${Math.max(...prices).toFixed(2)} ${unit}.`;
  // An SVG in an img does not always inherit the page's motion preference.
  const still = (media) => media.split(', ').map((q) => `${q} and (prefers-reduced-motion: reduce)`).join(', ');
  const narrow = `${phone}, ${tablet}`;
  const header = picture([
    [still(narrow), 'hero-narrow-static', '100%'],
    [still(laptop), 'hero-middle-static', '100%'],
    ['(prefers-reduced-motion: reduce)', 'hero-static', '100%'],
    [narrow, 'hero-narrow', '100%'],
    [laptop, 'hero-middle', '100%'],
  ], ['hero', '100%'], heroAlt);

  const card = (p, [medium, mediumWidth], [large, largeWidth]) => a(p.live ?? `${github}/${p.repo}`, picture([
    [phone, `${slug(p)}-small`, '100%'],
    [tablet, `${slug(p)}-card`, '100%'],
    [laptop, `${slug(p)}-${medium}`, mediumWidth],
  ], [`${slug(p)}-${large}`, largeWidth], `${p.name}. ${p.text} ${p.live ? 'Opens the live app.' : 'Opens the code.'}`));
  const full = (p, medium, large) => card(p, [medium, '100%'], [large, '100%']);
  const half = (p) => card(p, ['small', '49%'], ['card', '49%']);
  const gap = `<picture><source media="${narrow}" srcset="assets/gap.svg" width="0" /><img src="assets/gap.svg" width="1.9%" alt="" /></picture>`;
  // One paragraph without spaces. The cards wrap by themselves, two in a row or
  // one under another, and the space below each of them is part of its picture.
  const gallery = [
    full(lead, 'leadMiddle', 'lead'),
    ...rest.map((p, i) => half(p) + (i % 2 ? '' : gap)),
    ...(closing ? [full(closing, 'rowMiddle', 'row')] : []),
  ].join('');

  const live = projects.filter((p) => p.live);
  const noBreak = (s) => esc(s).replaceAll(' ', '&nbsp;').replaceAll('-', '&#8209;');
  const list = (items) => new Intl.ListFormat('en-GB').format(items);
  const pulls = `https://github.com/search?type=pullrequests&q=${encodeURIComponent(`is:pr is:merged is:public author:${identity.github} -user:${identity.github}`)}`;

  return `<p>${header}<br /><sub>Polish day-ahead power prices for every quarter-hour, ${esc(timeZone)}. Data from ${a(market.sourceUrl, esc(market.source))}, ${a(market.licenseUrl, esc(market.license))}.</sub></p>

<p>${esc(about)}</p>

<p>${stack.map(esc).join(' · ')}</p>

<p>${a(`https://www.linkedin.com/in/${identity.linkedin}/`, esc(identity.linkedinLabel))} · ${a(`mailto:${identity.email}`, esc(identity.email))}</p>

<h2>Projects</h2>

<p>${gallery}</p>

${live.length ? `<p>You can also read the code of ${list(live.map((p) => a(`${github}/${p.repo}`, noBreak(p.name))))}.</p>` : ''}

<h2>Open source</h2>

<p>I also fix things in energy and data libraries, among them ${list(openSource.map(noBreak))}. ${a(pulls, 'See my merged pull requests')}.</p>
`;
}

/** The README on a dark and a light page, for a look before publishing. */
function previewPage() {
  const content = readme().replaceAll('"assets/', '"../assets/');
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><title>GitHub profile preview</title>
<meta name="viewport" content="width=device-width, initial-scale=1">
<style>
  body{margin:0;font:16px/1.5 -apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;background:#222832}
  article{margin:20px auto;max-width:846px;padding:24px;background:#0d1117;color:#f0f6fc;color-scheme:dark;
          --border:#30363d;--link:#4493f8;border:1px solid var(--border);border-radius:8px}
  .light{background:#fff;color:#1f2328;color-scheme:light;--border:#d1d9e0;--link:#0969da}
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

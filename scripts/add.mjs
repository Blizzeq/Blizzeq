#!/usr/bin/env node
// Put a project on the profile, or update one that is already there.
//
//   node scripts/add.mjs graph-viz ~/Desktop/shot.png "Five questions that made graph theory."
//
// The live link comes from the website field of the repository. A new project
// goes second, right under the large one. data/README.md has the rest.

import { execFileSync } from 'node:child_process';
import { copyFile, readFile, rm, writeFile } from 'node:fs/promises';
import { dirname, extname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const [repo, shot, text] = process.argv.slice(2);
if (!repo) {
  console.error('node scripts/add.mjs <repository> [screenshot] ["One sentence, about 80 characters."]');
  process.exit(1);
}

const { identity } = JSON.parse(await readFile(join(root, 'data', 'profile.json'), 'utf8'));
const response = await fetch(`https://api.github.com/repos/${identity.github}/${repo}`);
if (response.status === 404) throw new Error(`${identity.github}/${repo} is not public, so its card would lead to an error page`);
if (!response.ok) throw new Error(`GitHub answered HTTP ${response.status}`);
const info = await response.json();

const file = join(root, 'data', 'projects.json');
const before = await readFile(file, 'utf8');
const projects = JSON.parse(before);
const index = projects.findIndex((p) => p.repo?.toLowerCase() === info.name.toLowerCase());
const project = index >= 0 ? projects[index] : {
  name: info.name.split(/[-_]/).map((w) => w[0].toUpperCase() + w.slice(1)).join(' '),
  text: info.description ?? '',
  repo: info.name,
};
if (text) project.text = text;
delete project.draft;

const page = info.homepage && await fetch(info.homepage).catch((err) => ({ status: err.message }));
if (page?.ok) project.live = info.homepage;
else {
  delete project.live;
  if (page) console.warn(`· ${info.homepage} does not open (${page.status}), the card will lead to the code`);
}

let undoShot = () => {};
if (shot) {
  project.shot = `${info.name.toLowerCase()}${extname(shot).toLowerCase()}`;
  const target = join(root, 'data', 'shots', project.shot);
  const old = await readFile(target).catch(() => null);
  undoShot = () => (old ? writeFile(target, old) : rm(target));
  await copyFile(shot, target);
  // The old crop belonged to the old screenshot.
  delete project.crop;
  delete project.lead;
}
if (index < 0) projects.splice(projects.findIndex((p) => !p.draft) + 1, 0, project);

// Short lists stay on one line, so the file is easy to edit by hand.
const json = JSON.stringify(projects, null, 2)
  .replace(/\[\s+(-?\d+),\s+(-?\d+),\s+(\d+)\s+\]/g, '[$1, $2, $3]')
  .replace(/\{\s+("dark": "[^"]+"),\s+("light": "[^"]+")\s+\}/g, '{ $1, $2 }');
await writeFile(file, `${json}\n`);
try {
  execFileSync('node', [join(root, 'scripts', 'build.mjs')], { stdio: ['inherit', 'ignore', 'inherit'] });
} catch {
  await writeFile(file, before);
  await undoShot();
  console.error('Nothing was changed.');
  process.exit(1);
}
console.log(`${index < 0 ? 'Added' : 'Updated'} ${project.name}. Look at scripts/preview.html, then commit and push as in data/README.md.`);

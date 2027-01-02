import assert from 'node:assert/strict';
import test from 'node:test';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { readyProjects } from './lib/projects.mjs';
import { projectCard } from './cards/project.mjs';
import projects from '../data/projects.json' with { type: 'json' };

const shots = mkdtempSync(join(tmpdir(), 'shots-'));
writeFileSync(join(shots, 'a.png'), '');
const good = { name: 'Woven Sorts', text: 'Sorting as woven cloth.', repo: 'woven-sorts', shot: 'a.png' };
const check = (change) => readyProjects([{ ...good, ...change }], shots);

test('the data file is correct', () => {
  readyProjects(projects, join(import.meta.dirname, '..', 'data', 'shots'));
});

test('a draft stays off the page and is not checked', () => {
  assert.deepEqual(readyProjects([good, { name: 'Later', draft: true }], shots), [good]);
});

test('a mistake names the project and the field', () => {
  assert.throws(() => check({ text: '' }), /Woven Sorts: "text" is missing/);
  assert.throws(() => check({ shot: undefined }), /Woven Sorts: "shot" is missing/);
  assert.throws(() => check({ shot: 'nothing.png' }), /data\/shots\/nothing.png does not exist/);
  assert.throws(() => check({ shot: { dark: 'a.png' } }), /both a "dark" and a "light"/);
  assert.throws(() => check({ live: 'example.com' }), /"live" has to start with https/);
  assert.throws(() => check({ crop: [0, 0] }), /"crop" has to be/);
  assert.throws(() => check({ crop: [0.5, 0, 900] }), /whole pixels/);
  assert.throws(() => check({ lead: [0, 0, 0] }), /"lead" has to be/);
  assert.throws(() => readyProjects([good, { ...good, name: 'Again', repo: 'Woven-Sorts' }], shots), /Again: "repo" Woven-Sorts is used/);
  assert.throws(() => check({ text: 'word '.repeat(40) }), /longer than two lines/);
  assert.throws(() => check({ name: 'A name that could never fit on a card' }), /"name" is too long/);
});

test('a card says where it leads and escapes its text', () => {
  assert.match(projectCard({ ...good, text: 'A & B <c>' }, 'card', ['x']), />Code<.*A &amp; B &lt;c&gt;/s);
  assert.match(projectCard({ ...good, live: 'https://example.com' }, 'card', ['x']), />Live</);
});

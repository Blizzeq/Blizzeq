import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { fits } from '../cards/project.mjs';

/** The files a screenshot consists of, one or one for each GitHub theme. */
export const shotFiles = (shot) => (typeof shot === 'object' ? [shot.dark, shot.light] : [shot]);

/** Name of everything generated for a project. A repository is unique and ASCII. */
export const slug = (project) => project.repo.toLowerCase();

/** Names of the cropped pictures, in the order of `shotFiles`. pictures.py writes them. */
export const pictureFiles = (project, kind) => (typeof project.shot === 'object' ? ['-dark', '-light'] : [''])
  .map((theme) => `${slug(project)}${theme}-${kind}.webp`);

/**
 * Projects ready to be shown. Throws a message that names the project and the
 * field, because whoever reads it has just edited data/projects.json.
 */
export function readyProjects(projects, shots) {
  const ready = projects.filter((p) => !p.draft);
  const repos = new Set();
  for (const project of ready) {
    const fail = (problem) => { throw new Error(`data/projects.json, ${project.name ?? 'a project without a name'}: ${problem}`); };
    for (const field of ['name', 'text', 'repo', 'shot']) {
      if (!project[field]) fail(`"${field}" is missing`);
    }
    if (repos.has(slug(project))) fail(`"repo" ${project.repo} is used by another project too`);
    repos.add(slug(project));
    if (project.live && !project.live.startsWith('https://')) fail('"live" has to start with https://');
    for (const file of shotFiles(project.shot)) {
      if (!file) fail('"shot" needs both a "dark" and a "light" file');
      if (!existsSync(join(shots, file))) fail(`data/shots/${file} does not exist`);
    }
    for (const field of ['crop', 'lead']) {
      const area = project[field];
      if (area && !(area.length === 3 && area.every(Number.isInteger) && area[2] > 0)) {
        fail(`"${field}" has to be [left, top, width] in whole pixels of the screenshot`);
      }
    }
    const problem = fits(project);
    if (problem) fail(problem);
  }
  if (!ready.length) throw new Error('data/projects.json has no project to show');
  return ready;
}

// `pnpm check:scope`: fail if this branch touches files outside its lane (see AGENTS.md).
// Changed files = committed since merge-base with main + staged/unstaged + untracked.
//
//   node tools/scripts/check-scope.ts [--base <ref>] [--branch <name>]
import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { checkScope, sitePlace, type Deletions, type TownTiles } from './scope.ts';
import { areaKey, townTiles } from '../pipeline/src/town-tiles.ts';

function git(args: string[]): string {
  return execFileSync('git', args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
}

function tryGit(args: string[]): string | null {
  try { return git(args); } catch { return null; }
}

const splitZ = (s: string) => s.split('\0').filter((x) => x.length > 0);

function currentBranch(): string {
  // symbolic-ref works on an unborn branch too; fails on detached HEAD.
  return tryGit(['symbolic-ref', '--short', 'HEAD'])?.trim() ?? 'HEAD';
}

function committedChanges(base: string): string[] {
  const mb = tryGit(['merge-base', 'HEAD', base])?.trim();
  if (!mb) {
    console.warn(`check:scope: no merge-base between HEAD and ${base}; checking only uncommitted files.`);
    return [];
  }
  return splitZ(git(['diff', '--name-only', '--no-renames', '-z', mb, 'HEAD']));
}

function workingChanges(): string[] {
  // -z: NUL-separated, unquoted paths. --no-renames: report old and new path separately.
  const out = git(['status', '--porcelain=v1', '-z', '--no-renames', '--untracked-files=all']);
  return splitZ(out).map((e) => e.slice(3));
}

/** The files the base has that are gone here, and origin/main's border and sites to judge them by (scope.ts).
 *  Always origin/main's, whatever --base says, so no branch can move the border; without them: no deletions. */
function deletions(base: string): Deletions | undefined {
  const mb = tryGit(['merge-base', 'HEAD', base])?.trim();
  const border = tryGit(['show', 'refs/remotes/origin/main:town/kommun.gen.json']);
  if (!mb || !border) return undefined;
  // against the working tree; a file taken out of git but still lying there isn't deleted
  const files = splitZ(git(['diff', '--name-only', '--diff-filter=D', '--no-renames', '-z', mb])).filter((f) => !existsSync(f));
  const sites: Record<string, [number, number]> = {};
  for (const name of new Set(files.map((f) => /^town\/sites\/([^/]+)\//.exec(f)?.[1]))) {
    const at = name && sitePlace(tryGit(['show', `refs/remotes/origin/main:town/sites/${name}/site.ts`]) ?? '');
    if (name && at) sites[name] = at;
  }
  return { files, border: JSON.parse(border) as Deletions['border'], sites };
}

function main() {
  const args = process.argv.slice(2);
  const bi = args.indexOf('--base');
  // origin/main first: the local `main` is the main checkout's branch, which nobody pulls while
  // agents work in worktrees, so it goes stale and other lanes' merged files would show up here.
  const base = bi >= 0 ? args[bi + 1] : (tryGit(['rev-parse', '--verify', '--quiet', 'refs/remotes/origin/main']) ? 'origin/main' : 'main');

  const top = tryGit(['rev-parse', '--show-toplevel'])?.trim();
  if (!top) { console.error('check:scope: not inside a git repository'); process.exit(1); }
  process.chdir(top);

  // --branch: CI checks out a detached merge commit, so it names the pull request's head branch.
  const bri = args.indexOf('--branch');
  const branch = bri >= 0 && args[bri + 1] ? args[bri + 1] : currentBranch();
  if (branch === 'main') {
    console.warn('check:scope: on main - no lane to check. Work on tile/<id>, core/<area> or vehicle/<name> (see AGENTS.md).');
    process.exit(0);
  }

  const files = [...committedChanges(base), ...workingChanges()];
  const { lane, violations } = checkScope(branch, files, regionTowns(), vehicleFolders(), deletions(base));

  if (lane === 'unknown') {
    console.error(`check:scope: branch "${branch}" is not a lane. Use tile/<id>, core/<area> or vehicle/<name> (see AGENTS.md).`);
    process.exit(1);
  }
  if (violations.length > 0) {
    console.error(`check:scope: ${violations.length} file(s) outside lane ${lane} (branch ${branch}):`);
    for (const f of violations) console.error(`  ${f}`);
    console.error('Move these changes to the right lane/branch, or revert them. Never hand-edit *.gen.json.');
    process.exit(1);
  }
  console.log(`check:scope: ok - ${new Set(files).size} changed file(s), all inside lane ${lane}.`);
}

/** The folders under assets/vehicles (as checked out): the vehicles a vehicle/<name>-<word> branch can be about. */
function vehicleFolders(): string[] {
  try { return readdirSync('assets/vehicles', { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name); } catch { return []; }
}

/** The region's towns but Älmhult, with the tiles of their boxes (town/region.json as checked out). */
function regionTowns(): TownTiles[] {
  try {
    const grid = JSON.parse(readFileSync('town/grid.json', 'utf8')) as { name: string; tileSize: number };
    const region = JSON.parse(readFileSync('town/region.json', 'utf8')) as { towns: { name: string; minX: number; maxX: number; minZ: number; maxZ: number }[] };
    return region.towns.filter((t) => areaKey(t.name) !== areaKey(grid.name)).map((t) => ({ key: areaKey(t.name), ...townTiles(t, grid.tileSize) }));
  } catch {
    return [];
  }
}

main();

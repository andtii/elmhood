// Which build of the game server belongs to a commit, from git alone: what deploy/cloudflare/build.sh writes to
// bin/server-build when it builds that commit. What the server is made of is listed there and read from there.
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';

/** The lists build.sh fills in from the files there are, in its order. */
const LISTS: Record<string, RegExp> = {
  $games: /^town\/tiles\/[^/]+\/games\.json$/,
  $areas: /^town\/areas\/[^/]+\/roads\.gen\.json$/,
  $busareas: /^town\/areas\/[^/]+\/buses\.json$/,
};

/** The paths of build.sh's `inputs`, its lists filled in from `files` (a commit's files). */
export function serverInputs(buildSh: string, files: readonly string[]): string[] {
  const line = /^inputs="(.*)"$/m.exec(buildSh)?.[1];
  if (!line) throw new Error('no `inputs="…"` in deploy/cloudflare/build.sh');
  return line.split(' ').flatMap((p) => {
    if (!p.startsWith('$')) return [p];
    const re = LISTS[p];
    if (!re) throw new Error(`build.sh lists ${p}, which serverBuild.ts doesn't know`);
    return files.filter((f) => re.test(f)).sort();
  });
}

/** The build id of the server at `commit`, in the clone at `root`. */
export function serverBuild(root: string, commit: string): string {
  const git = (...args: string[]) => execFileSync('git', args, { cwd: root, encoding: 'utf8', maxBuffer: 1 << 26 });
  const sh = git('show', `${commit}:deploy/cloudflare/build.sh`);
  const files = git('ls-tree', '-r', '-z', '--name-only', commit, 'town/tiles', 'town/areas').split('\0');
  return createHash('sha1').update(git('rev-parse', ...serverInputs(sh, files).map((p) => `${commit}:${p}`))).digest('hex');
}

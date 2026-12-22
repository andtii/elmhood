// What a branch has changed, from git: for check:scope and the browser check's choice of steps.
import { execFileSync } from 'node:child_process';

export function git(args: string[]): string {
  return execFileSync('git', args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
}

export function tryGit(args: string[]): string | null {
  try { return git(args); } catch { return null; }
}

export const splitZ = (s: string) => s.split('\0').filter((x) => x.length > 0);

/** The files committed since HEAD left `base` (a renamed one by both its names); null: git finds no common commit. */
export function committedChanges(base: string): string[] | null {
  const mb = tryGit(['merge-base', 'HEAD', base])?.trim();
  return mb ? splitZ(git(['diff', '--name-only', '--no-renames', '-z', mb, 'HEAD'])) : null;
}

/** The files changed but not committed, untracked ones too. */
export function workingChanges(): string[] {
  // -z: NUL-separated, unquoted paths. --no-renames: report old and new path separately.
  const out = git(['status', '--porcelain=v1', '-z', '--no-renames', '--untracked-files=all']);
  return splitZ(out).map((e) => e.slice(3));
}

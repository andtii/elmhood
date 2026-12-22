// Which commit of main `pnpm release` deploys (release.ts): the newest whose CI is green, of those that
// may be: newer than what is live, or from the merges just made. A newer one still in CI is no reason to
// wait: every merge would put the deploy off. Pure.

/** One of CI's runs on main, as `gh run list --json headSha,status,conclusion` tells it. */
export type CiRun = { headSha: string; status: string; conclusion: string | null };

/** What CI says of a commit. `none`: it has no run (yet); `dropped`: CI keeps only the newest waiting run on
 *  main (ci.yml), so the merges between have none that finished, which is no fault of theirs. */
export type CiState = 'green' | 'red' | 'dropped' | 'waiting' | 'none';

export function ciState(sha: string, runs: readonly CiRun[]): CiState {
  const of = runs.filter((r) => r.headSha === sha);
  if (!of.length) return 'none';
  if (of.some((r) => r.status === 'completed' && r.conclusion === 'success')) return 'green';
  if (of.some((r) => r.status !== 'completed')) return 'waiting';
  return of.every((r) => r.conclusion === 'cancelled') ? 'dropped' : 'red';
}

export type Choice =
  | { next: 'deploy'; sha: string; /** the newer ones, newest first, and why each has to wait for the next release */ left: { sha: string; ci: CiState }[] }
  | { next: 'wait' | 'stop' };

/** `shas`: the commits that may be deployed, the newest first. */
export function choose(shas: readonly string[], runs: readonly CiRun[]): Choice {
  const ci = shas.map((sha) => ({ sha, ci: ciState(sha, runs) }));
  const i = ci.findIndex((c) => c.ci === 'green');
  if (i >= 0) return { next: 'deploy', sha: ci[i]!.sha, left: ci.slice(0, i) };
  // the newest without a run has only just been merged; an older one without gets none any more
  return { next: ci.some((c) => c.ci === 'waiting') || ci[0]?.ci === 'none' ? 'wait' : 'stop' };
}

/** The commit the live site says it runs (the `x-elmhood-commit` of /health, worker.ts), or '' (one from before it said). */
export const liveCommit = (header: string | null) => (/^[0-9a-f]{7,40}$/.test(header ?? '') ? header! : '');

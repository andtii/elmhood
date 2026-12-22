// When the release asks GitHub or the live site again (release.ts). A dropped connection is not an
// answer: a TLS handshake that times out, a reset, a 502 from GitHub's front. Those are asked again,
// a few times with a growing wait; a real answer (CI red, not mergeable, a pull request that isn't
// there) still stops the release as before. A merge is never sent twice. Pure.

/** Is this failure of a `gh` or `git` call the network's, not GitHub's answer? */
export function transient(out: string): boolean {
  return /TLS handshake timeout|i\/o timeout|timed? ?out|connection (reset|refused)|reset by peer|broken pipe|unexpected EOF|\bEOF\b|could not resolve host|no such host|dial tcp|network is unreachable|temporary failure|HTTP (502|503|504)|50[234] (Bad Gateway|Service Unavailable|Gateway Time-?out)|Something went wrong|stream error|socket hang up|ECONNRESET|ETIMEDOUT|EAI_AGAIN/i.test(out);
}

/** How many times one question is asked, and the wait before the n-th time again (ms). */
export const TRIES = 6;
export const waitBefore = (n: number) => Math.min(60_000, 5_000 * 2 ** (n - 1));

/** After the `n`-th failed asking (1-based) with output `out`: ask again (after `waitBefore(n)`), or stop. */
export const askAgain = (n: number, out: string) => n < TRIES && transient(out);

/**
 * What CI's run on main says (`status conclusion`) of the commit to deploy. `moved`: main has a newer commit. CI keeps
 * only the newest waiting run there (ci.yml), so a dropped one means: wait for the newer commit's, which holds this one.
 */
export function afterCi(ci: string, moved: boolean): 'wait' | 'deploy' | 'newer' | 'stop' {
  if (!ci.startsWith('completed')) return 'wait';
  if (ci === 'completed success') return 'deploy';
  return ci === 'completed cancelled' && moved ? 'newer' : 'stop';
}

/**
 * After `gh pr merge` failed with `out`: the pull request may have been merged all the same (the
 * connection dropped after GitHub did it). `state` is what a fresh look says (null: the look failed
 * too). Merged: count it, and never send the merge again; a dropped connection and still open: try
 * once more; anything else (a real refusal): skip it as before.
 */
export function afterMergeFailed(out: string, state: string | null, n: number): 'merged' | 'again' | 'skip' {
  if (state === 'MERGED') return 'merged';
  if (state === 'OPEN' && askAgain(n, out)) return 'again';
  if (state === null && askAgain(n, out)) return 'again';
  return 'skip';
}

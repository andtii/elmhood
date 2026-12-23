// What the scripts that a workflow runs with its own token share (wishes.ts, pr-epic.ts, notes-issues.ts): the
// repository and the token, and how they end when GitHub answers no more. That token has 1,000 calls an hour for
// all of a repository's workflows together.
import { execFileSync } from 'node:child_process';
import { GitHubError, githubRest, type GitHubRest } from '../../packages/protocol/src/githubRest.ts';

export const REPO = process.env.GITHUB_REPOSITORY || 'andtii/elmhood';

/** The workflow's token; by hand, where nothing is written (`ghLogin`), gh's own sign-in will do. */
export function workflowToken(ghLogin = false): string {
  const token = process.env.GITHUB_TOKEN || (ghLogin ? execFileSync('gh', ['auth', 'token'], { encoding: 'utf8' }).trim() : '');
  if (!token) { console.error('GITHUB_TOKEN is not set'); process.exit(1); }
  return token;
}

export const workflowGitHub = (userAgent: string, ghLogin = false): GitHubRest => githubRest({ repo: REPO, token: workflowToken(ghLogin), userAgent });

/** Does GitHub say that the hour's calls are used up, or that they come too fast? */
export const isRateLimit = (message: string) => /\b(403|429)\b.*rate limit/is.test(message);

/** Runs `work`. With the hour's calls used up it ends with a warning, not red: the next run, within 10 minutes, does what is left. */
export async function whileGitHubAnswers(work: () => Promise<void>, warn: (s: string) => void = console.log): Promise<void> {
  try { await work(); } catch (e) {
    if (!(e instanceof GitHubError) || !isRateLimit(e.message)) throw e;
    warn("::warning::GitHub's calls for this hour are used up: the next run does what is left");
  }
}

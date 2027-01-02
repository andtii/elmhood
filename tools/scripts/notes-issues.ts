// Closes the GitHub issues of the game's sticky notes that were taken down (packages/protocol/src/
// noteIssues.ts), reading the public notes list (the hidden ones too: `?all=1`, else their issues would be closed as if taken down). It opens none: a note gets its issue when an admin
// approves it in Dev (noteRequests.ts). Run by .github/workflows/notes-issues.yml every 10 minutes with the
// workflow's own GITHUB_TOKEN; no secret to set up. By hand: GITHUB_TOKEN=… node tools/scripts/notes-issues.ts
import type { NotesReply } from '../../packages/protocol/src/notes.ts';
import { githubIssueStore, syncIssues } from '../../packages/protocol/src/noteIssues.ts';
import { GitHubError } from '../../packages/protocol/src/githubRest.ts';
import { isRateLimit, REPO, whileGitHubAnswers, workflowToken } from './workflowGitHub.ts';

const token = workflowToken();
const notesUrl = process.env.NOTES_URL || 'https://elmhood.com/notes?all=1';

const r = await fetch(notesUrl, { headers: { 'user-agent': 'elmhood-notes-issues' } });
if (!r.ok) { console.error(`${notesUrl}: ${r.status}`); process.exit(1); }
const { notes } = (await r.json()) as NotesReply;
console.log(`${notes.length} notes on the boards`);

await whileGitHubAnswers(async () => {
    const cfg = { token, repo: REPO, fetch };
    const store = await githubIssueStore(cfg, new Set(notes.map((n) => n.id)));
    let errors: string[] = [];
    for (let round = 0; round < 20; round++) {
        const res = await syncIssues(notes, cfg, store, { open: false });
        errors = res.errors;
        if (res.opened.length) console.log(`opened #${res.opened.join(', #')}`);
        if (res.closed.length) console.log(`closed #${res.closed.join(', #')}`);
        for (const e of res.errors) console.error(e);
        // the hour's calls used up: the next run does what is left
        const limited = res.errors.find(isRateLimit);
        if (limited) throw new GitHubError(429, limited);
        if (!res.more || (!res.opened.length && !res.closed.length)) break;
    }
    if (errors.length) process.exitCode = 1;
});

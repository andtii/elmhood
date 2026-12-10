// Mirrors the game's sticky notes to GitHub issues (packages/protocol/src/noteIssues.ts): reads the
// public notes list and opens an issue per note in the milestone "Anslagstavlan", closing the issues
// of notes that were taken down. Run by .github/workflows/notes-issues.yml every 10 minutes with the
// workflow's own GITHUB_TOKEN; no secret to set up. By hand: GITHUB_TOKEN=… node tools/scripts/notes-issues.ts
import type { NotesReply } from '../../packages/protocol/src/notes.ts';
import { githubIssueStore, syncIssues } from '../../packages/protocol/src/noteIssues.ts';

const token = process.env.GITHUB_TOKEN;
const repo = process.env.GITHUB_REPOSITORY || 'andtii/elmhood';
const notesUrl = process.env.NOTES_URL || 'https://elmhood.com/notes';
if (!token) { console.error('GITHUB_TOKEN is not set'); process.exit(1); }

const r = await fetch(notesUrl, { headers: { 'user-agent': 'elmhood-notes-issues' } });
if (!r.ok) { console.error(`${notesUrl}: ${r.status}`); process.exit(1); }
const { notes } = (await r.json()) as NotesReply;
console.log(`${notes.length} notes on the boards`);

const cfg = { token, repo, fetch };
const store = await githubIssueStore(cfg, new Set(notes.map((n) => n.id)));
let errors: string[] = [];
for (let round = 0; round < 20; round++) {
    const res = await syncIssues(notes, cfg, store);
    errors = res.errors;
    if (res.opened.length) console.log(`opened #${res.opened.join(', #')}`);
    if (res.closed.length) console.log(`closed #${res.closed.join(', #')}`);
    for (const e of res.errors) console.error(e);
    if (!res.more || (!res.opened.length && !res.closed.length)) break;
}
process.exit(errors.length ? 1 : 0);

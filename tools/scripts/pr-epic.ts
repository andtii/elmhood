// Puts each open pull request on its epic (packages/protocol/src/prEpic.ts): one without a line
// `Del av #n` gets one, from the epic of an issue it names, else from what its files are about. The
// develop board then shows the pull request on that epic. Run by .github/workflows/pr-epic.yml with
// the workflow's own token; never checks out or runs a pull request's code.
// `node tools/scripts/pr-epic.ts --print`: what it would do, with your gh login, changing nothing.
import { execFileSync } from 'node:child_process';
import { githubRest, orNull } from '../../packages/protocol/src/githubRest.ts';
import { parentOf } from '../../packages/protocol/src/develop.ts';
import { pathsOf, withEpic } from '../../packages/protocol/src/developTypes.ts';
import { epicNote, hasEpic, namedIssues, pickEpic } from '../../packages/protocol/src/prEpic.ts';

const print = process.argv.includes('--print');
const repo = process.env.GITHUB_REPOSITORY || 'andtii/elmhood';
const token = process.env.GITHUB_TOKEN || (print ? execFileSync('gh', ['auth', 'token'], { encoding: 'utf8' }).trim() : '');
if (!token) { console.error('GITHUB_TOKEN is not set'); process.exit(1); }
const gh = githubRest({ repo, token, userAgent: 'elmhood-pr-epic' });

type Pull = { number: number; title: string; body: string | null; draft?: boolean };
type Issue = { number: number; body: string | null; pull_request?: unknown };

const open = (await gh<Issue[]>('GET', '/issues?labels=epic&state=open&per_page=100')).filter((i) => !i.pull_request);
const epics = new Set(open.map((i) => i.number));
/** the folders each epic names itself (made on the board: its section Mappar) */
const own = Object.fromEntries(open.map((i) => [i.number, pathsOf(i.body)]).filter(([, p]) => (p as string[]).length));
const pulls = await gh<Pull[]>('GET', '/pulls?state=open&per_page=100');
for (const pr of pulls) {
    if (hasEpic(pr.body)) continue;
    // an issue it names: an epic itself, or the epic it is part of
    const parents = await Promise.all(namedIssues(pr).map(async (n) => {
        if (epics.has(n)) return n;
        const i = await orNull(gh<Issue>('GET', `/issues/${n}`));
        return i && !i.pull_request ? parentOf(i.body) : undefined;
    }));
    const files = (await gh<{ filename: string }[]>('GET', `/pulls/${pr.number}/files?per_page=100`)).map((f) => f.filename);
    const pick = pickEpic(parents, files, epics, own);
    if (!pick) { console.log(`#${pr.number}: no epic`); continue; }
    console.log(`#${pr.number}: epic #${pick.epic} (${pick.reason})${print ? ' [--print: not written]' : ''}`);
    if (!print) await gh('PATCH', `/pulls/${pr.number}`, { body: withEpic(pr.body ?? '', pick.epic, epicNote(pick.reason)) });
}

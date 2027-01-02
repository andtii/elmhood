// Works out where the players' wishes are on their way and puts it on the branch `wishes`
// (packages/protocol/src/wishes.ts, AGENTS.md section 41). Run by .github/workflows/wishes.yml with
// the workflow's own token, which is all it needs.
//
//   node tools/scripts/wishes.ts            work it out and publish it when it has changed
//   node tools/scripts/wishes.ts --print    only show it (GITHUB_TOKEN, or gh's own sign-in)
import {
  DONE_LABEL, HIDDEN_LABEL, PLANNED_LABEL, readBoard, sameBoard, wishBoard, WISHES_BRANCH, WISHES_FILE, type GhPull,
} from '../../packages/protocol/src/wishes.ts';
import { readNews } from './newsFiles.ts';
import { allPages, issuesFor, readByGit } from './wishesRead.ts';
import { REPO, whileGitHubAnswers, workflowGitHub } from './workflowGitHub.ts';

const print = process.argv.includes('--print');

await whileGitHubAnswers(async () => {
  const gh = workflowGitHub('elmhood-wishes', print);
  const { claims, old, hasBranch } = readByGit(process.env.WISHES_REPO || `https://github.com/${REPO}.git`);
  let before = null;
  try { before = old ? readBoard(JSON.parse(old)) : null; } catch { /* write it anew */ }

  const news = readNews().news.flatMap((n) => n.wish ?? []);
  const [pulls, { issues, told }] = await Promise.all([allPages<GhPull>(gh, '/pulls?state=open'), issuesFor(gh, claims, news, before)]);
  const board = wishBoard(Date.now(), issues, pulls, claims, news);
  board.told = { ...told, ...board.told };
  const json = `${JSON.stringify(board, null, 1)}\n`;
  if (print) { process.stdout.write(json); return; }
  if (before && sameBoard(readBoard(board)!, before)) { console.log('nothing new'); return; }

  // the labels people (the owner, a release) put on issues
  const labels = new Set((await allPages<{ name: string }>(gh, '/labels')).map((l) => l.name));
  for (const [name, color, description] of [
    [PLANNED_LABEL, 'f2c14e', 'Sitter på Planeras i Idéverkstan'],
    [DONE_LABEL, '6fa36b', 'Finns i spelet'],
    [HIDDEN_LABEL, 'bfbfbf', 'Lappen syns inte på Idéväggen i spelet'],
  ] as const) if (!labels.has(name)) { await gh('POST', '/labels', { name, color, description }); console.log(`made the label ${name}`); }

  // one commit without a parent, always: the branch is a copy of the state, not its history
  const tree = await gh<{ sha: string }>('POST', '/git/trees', { tree: [{ path: WISHES_FILE, mode: '100644', type: 'blob', content: json }] });
  const commit = await gh<{ sha: string }>('POST', '/git/commits', { message: 'Wishes', tree: tree.sha, parents: [] });
  if (hasBranch) await gh('PATCH', `/git/refs/heads/${WISHES_BRANCH}`, { sha: commit.sha, force: true });
  else await gh('POST', '/git/refs', { ref: `refs/heads/${WISHES_BRANCH}`, sha: commit.sha });
  console.log(`${board.planned.length} planned, ${board.building.length} being built, ${Object.keys(board.notes).length} notes`);
});

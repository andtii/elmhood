// Pure part of `pnpm release`'s last step: which wishes went live with a release, and what their
// issues on GitHub are told (AGENTS.md section 41).
import type { News } from '../../packages/protocol/src/news.ts';
import { DONE_LABEL, PLANNED_LABEL } from '../../packages/protocol/src/wishes.ts';

/** `gh issue view --json state,labels,comments` */
export type MarkedIssue = { state: string; labels: { name: string }[]; comments: { body: string }[] };

/** News older than this was marked long ago. */
const DAYS = 30;

const marker = (n: News) => `<!-- elmhood-news:${n.id} -->`;

/** The news whose wishes may not have been told yet (history told afterwards never is: it went live long ago). */
export const wishesToMark = (news: News[], now: number) => news.filter((n) => n.wish && !n.history && now - Date.parse(n.date) < DAYS * 86_400_000);

/**
 * The `gh` commands that tell an issue its wish is live; none if it has been told. A planned wish is
 * done: it gets the label and is closed. A note nobody planned may hold more wishes than this one,
 * so it only gets the comment.
 */
export function doneSteps(n: News, issue: MarkedIssue): string[][] {
  if (issue.comments.some((c) => c.body.includes(marker(n)))) return [];
  const id = String(n.wish), steps = [['issue', 'comment', id, '--body', `Nu finns det i spelet: **${n.title}**. ${n.text}\n${marker(n)}`]];
  if (issue.labels.some((l) => l.name === PLANNED_LABEL)) {
    steps.push(['issue', 'edit', id, '--add-label', DONE_LABEL]);
    if (issue.state === 'OPEN') steps.push(['issue', 'close', id]);
  }
  return steps;
}

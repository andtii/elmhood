// How far the epics have come: by their checklist's goals, else by their issues (pure, tested in
// epics.test.ts). For the board, its page of epics and the admin page's overview.
import type { Card, DevelopView } from '@elmhood/protocol';

export type EpicSum = {
    epic: Card; parts: Card[]; pulls: DevelopView['pulls'];
    done: number; total: number;
    /** 0..1 */
    share: number;
    /** "2 issues, 1 PR" */
    said: string;
};

/** An epic's issues and pull requests, and how far it has come. */
export function epicSum(v: Pick<DevelopView, 'cards' | 'pulls'>, epic: Card): EpicSum {
    const parts = v.cards.filter((c) => c.of === epic.n), pulls = v.pulls.filter((p) => p.epic === epic.n);
    const { done, total } = epic.checks ?? { done: parts.filter((c) => c.status === 'done').length, total: parts.length };
    const said = [parts.length === 1 ? '1 issue' : parts.length ? `${parts.length} issues` : 'inga issues än', pulls.length ? `${pulls.length} PR` : ''].filter(Boolean).join(', ');
    return { epic, parts, pulls, done, total, share: total ? done / total : 0, said };
}

/** Every epic, those under way first. */
export const epicSums = (v: Pick<DevelopView, 'cards' | 'pulls'>) => v.cards.filter((c) => c.type === 'epic')
    .sort((a, b) => (a.status === 'done' ? 1 : 0) - (b.status === 'done' ? 1 : 0) || a.n - b.n).map((c) => epicSum(v, c));

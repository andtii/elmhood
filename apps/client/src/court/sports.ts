// The team games played on a court (AGENTS.md section 45), each its rules and how it looks: the
// ball, whether the players carry sticks, the markings, the boards' height, the floor. A board's
// kind picks one; its court gives the size.
import type { Board, GameKind } from '@elmhood/protocol';
import { FOTBOLL, INNEBANDY, type TeamRules } from './team.ts';

export type Sport = {
    kind: GameKind;
    rules: Omit<TeamRules, 'len' | 'wid'>;
    /** players carry a stick (innebandy) or play with their feet */
    stick: boolean;
    /** the ball's look: plain, or a football's dark patches */
    ball: { colour: string; patches: boolean };
    lines: 'innebandy' | 'fotboll';
    boardH: number;
    /** the floor indoors and out; football's grass is mown in stripes */
    floor: { indoor: string; outdoor: string; stripes: boolean };
};

export const SPORTS: Record<string, Sport> = {
    innebandy: {
        kind: 'innebandy', rules: INNEBANDY, stick: true, ball: { colour: '#fbfbf6', patches: false },
        lines: 'innebandy', boardH: 0.5, floor: { indoor: '#3f6fae', outdoor: '#3c8a4a', stripes: false },
    },
    fotboll: {
        kind: 'fotboll', rules: FOTBOLL, stick: false, ball: { colour: '#fbfbf6', patches: true },
        lines: 'fotboll', boardH: 0.45, floor: { indoor: '#2f7f45', outdoor: '#3f8f45', stripes: true },
    },
};

export const sportOf = (kind: GameKind): Sport => SPORTS[kind] ?? SPORTS.innebandy!;

/** Whether a kind is one of these team games (badminton has a court too, but its own game: badminton/). */
export const isTeamSport = (kind: string) => kind in SPORTS;

/** The rules of a board's game, sized to its court. */
export function rulesFor(b: Board): TeamRules {
    const c = b.court!;
    return { ...sportOf(b.kind).rules, len: c.len, wid: c.wid };
}

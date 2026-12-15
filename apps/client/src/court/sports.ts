// The team games played on a court (AGENTS.md section 45), each its rules and how it looks: the
// ball (or puck), whether the players carry sticks, the markings, the boards' height, the floor. A board's
// kind picks one; its court gives the size.
import type { Board, GameKind } from '@elmhood/protocol';
import { FOTBOLL, HOCKEY, INNEBANDY, type SportRules, type TeamRules } from '@elmhood/sports';

export type Sport = {
    kind: GameKind;
    rules: SportRules;
    /** players carry a stick (innebandy) or play with their feet */
    stick: boolean;
    /** the ball's look: plain, or a football's dark patches; or a hockey puck */
    ball: { colour: string; patches: boolean; puck?: boolean };
    lines: 'innebandy' | 'fotboll' | 'hockey';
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
    hockey: {
        kind: 'hockey', rules: HOCKEY, stick: true, ball: { colour: '#141414', patches: false, puck: true },
        lines: 'hockey', boardH: 1.1, floor: { indoor: '#eaf2f5', outdoor: '#e2edf2', stripes: false },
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

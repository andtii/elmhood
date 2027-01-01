// A hand controller's buttons in the games: the one table. What a game reads and what its hints say come from the same
// line, so they can't part. Every action on LB, RB, LT or RT has a second button: an iPad doesn't always report those
// in full screen. (In town: buttons.ts. This file comes with the games, not with the page's first download.)
import { BUTTON } from './buttons.ts';
import type { Shown } from './names.ts';
import { btn } from './playing.ts';
import { presses } from './pad.ts';

/** What it does, as the hint says it ('' says nothing), and the buttons that do it: the first is the one named. */
export type Does = readonly [says: string, ...buttons: Shown[]];

export const POOL = {
    aim: ['siktar', 'LStick'], spin: ['ger effekt', 'RStick'], shoot: ['stöter: håll och släpp', 'RT', 'A'],
    top: ['visar ovanifrån', 'Y'], white: ['flyttar fri vit', 'DPad'], away: ['går åt sidan', 'B'],
} as const satisfies Record<string, Does>;
export const SHUFFLE = {
    move: ['flyttar', 'DPad'], aim: ['siktar', 'LStick'], shoot: ['skjuter: håll och släpp', 'RT', 'A'], level: ['', 'Y'], away: ['går åt sidan', 'B'],
} as const satisfies Record<string, Does>;
export const BOWLING = {
    aim: ['siktar', 'LStick'], move: ['flyttar', 'RStick'], roll: ['rullar: håll och släpp', 'RT', 'A'],
    left: ['skruvar', 'LB', 'Left'], right: ['', 'RB', 'Right'], ball: ['byter klot', 'X'], bumpers: ['fäller räcken', 'Y'], away: ['går åt sidan', 'B'],
} as const satisfies Record<string, Does>;
export const BASKET = {
    aim: ['siktar', 'LStick'], shoot: ['kastar: håll, släpp på grönt', 'A'], back: ['byter plats', 'LB', 'Left'], on: ['', 'RB', 'Right'],
    level: ['', 'Y'], mode: ['', 'X'], away: ['går åt sidan', 'B'],
} as const satisfies Record<string, Does>;
export const BOULE = {
    aim: ['siktar', 'LStick'], throw: ['kastar', 'A'], loft: ['byter höjd', 'X'], left: ['skruvar', 'LB', 'Left'], right: ['', 'RB', 'Right'],
    shoot: ['siktar för skott', 'RT', 'Up'], measure: ['mäter', 'Y'], away: ['går åt sidan', 'B'],
} as const satisfies Record<string, Does>;
export const GOLF = {
    look: ['siktar', 'RStick'], throw: ['kastar: håll och släpp', 'RT', 'A'], lean: ['vinklar under kastet', 'LStick'],
    left: ['', 'Left'], right: ['', 'Right'], up: ['byter disc', 'Up'], down: ['', 'Down'], hand: ['byter hand', 'RB', 'X'],
} as const satisfies Record<string, Does>;
export const COURT = {
    run: ['spring', 'LStick'], a: ['skjut', 'A', 'RT'], b: ['passa', 'X', 'B'], sprint: ['spurta', 'LB', 'RB', 'LT'],
} as const satisfies Record<string, Does>;
export const PINGIS = {
    move: ['följ ringen', 'LStick'], skruv: ['skruv', 'A', 'RT'], skar: ['skär', 'X', 'LT'], serve: ['serva', 'B', 'Y'], sprint: ['spring', 'LB', 'RB'],
} as const satisfies Record<string, Does>;
export const BADMINTON = {
    run: ['till guldringen', 'LStick'], a: ['smash', 'A', 'RT'], b: ['kort', 'X', 'B', 'LT'],
} as const satisfies Record<string, Does>;

/** The outdoor gym (gym/): the stick leans too. */
export const GYM_PAD = {
    left: ['', 'Left', 'LB', 'X'], right: ['', 'Right', 'RB', 'Y'], act: ['', 'A', 'RT'], away: ['', 'B'],
} as const satisfies Record<string, Does>;

/** The arcade's machines: each says itself what the buttons do in it (arcade/games/types.ts: `padHow`). */
export const ARCADE = {
    go: ['', 'LStick', 'DPad'], a: ['', 'A', 'RT'], b: ['', 'X', 'LT'], view: ['', 'Y'], away: ['', 'B'],
} as const satisfies Record<string, Does>;
/** Bangolfen's eighteen holes, and the summer course behind its door. */
export const MINIGOLF = {
    aim: ['sikte, styrka', 'LStick'], hit: ['slår', 'A'], look: ['överblick', 'Y'],
} as const satisfies Record<string, Does>;
/** The games behind a portal (portalgame/controls.ts); their cards are input/focus.ts'. */
export const BERGET = {
    steer: ['svänger och trampar, i luften snurr och volt', 'LStick'], fast: ['fart, i luften framåtvolt', 'RT'], slow: ['bromsar, i luften bakåtvolt', 'LT'], jump: ['hopp: håll och släpp', 'A'],
    g1: ['grepp i luften', 'X'], g2: ['', 'B'], g3: ['', 'Y'], g4: ['', 'RB'], again: ['reser dig', 'Back'], gear: ['byter skidor och bräda', 'LB'], look: ['bakåt: tittar bakåt', 'RStick'],
} as const satisfies Record<string, Does>;
export const FJALLET = {
    steer: ['styr, i luften spinn och flippar', 'LStick'], jump: ['hopp: håll och släpp', 'A'], boost: ['boost', 'RT', 'RB', 'LS'],
    g1: ['grabs i luften', 'X'], g2: ['', 'Y'], g3: ['', 'B'], g4: ['', 'LB'], pause: ['paus', 'Start'],
} as const satisfies Record<string, Does>;
export const FLYG = {
    steer: ['styr', 'LStick'], fast: ['fart', 'RT', 'X'], slow: ['sakta', 'LT', 'B'], roll: ['rulle', 'Y'], act: ['', 'A'], pause: ['paus', 'Start'],
} as const satisfies Record<string, Does>;
export const BMX = {
    steer: ['svänger och trampar, i luften snurr och volt', 'LStick'], fast: ['trampar, i luften framåtvolt', 'RT'], slow: ['bromsar, i luften bakåtvolt', 'LT'], jump: ['hopp: håll och släpp', 'A'],
    whip: ['tailwhip', 'X'], bar: ['barspin', 'Y'], hands: ['utan händer', 'B', 'RB'], again: ['tillbaka upp', 'Back'], pause: ['paus', 'Start'],
} as const satisfies Record<string, Does>;

const at = (b: Shown): number | undefined => (BUTTON as Partial<Record<Shown, number>>)[b];
const buttons = (d: Does) => (d.slice(1) as Shown[]).map(at).filter((i) => i !== undefined);

/** Whether one of its buttons is down. */
export const holds = (pad: Gamepad, d: Does) => buttons(d).some((i) => !!pad.buttons[i]?.pressed);
/** Whether one of its buttons went down since it was last asked about. */
export function hits() {
    const pressed = presses();
    return (pad: Gamepad, d: Does) => buttons(d).map((i) => pressed(pad, i)).some(Boolean);
}
/** The one of them named, for a hint in a line of its own. */
export const named = (d: Does) => btn(d[1]!);
/** The game's hint: every button and what it does. */
export const padLine = (table: Readonly<Record<string, Does>>) => Object.values(table).filter((d) => d[0]).map((d) => `${named(d)} ${d[0]}`).join(' · ');

/** Whether the game has the controller: a panel one walks on beside has its buttons (`taken`, pad.ts). */
const there = (pad: Gamepad | null) => !!pad?.buttons.length;

/** The same as a list, for a game's own menu. */
export const padHelp = (table: Readonly<Record<string, Does>>) => Object.values(table).filter((d) => d[0]).map((d) => `<div><dt>${named(d)}</dt><dd>${d[0]}</dd></div>`).join('');

/** A plain button as a meter's: 'down' as one takes hold, 'up' as one lets go, 'lost' when the controller is gone
 *  meanwhile. What is held as the turn begins (`rest` until then) must be let go first: it chose something else. */
export function holdOf(b: keyof typeof BUTTON) {
    let was = false, armed = false;
    return {
        rest() { was = armed = false; },
        look(pad: Gamepad | null): '' | 'down' | 'up' | 'lost' {
            const now = !!pad?.buttons[BUTTON[b]]?.pressed;
            if (!armed) { armed = !!pad && !now; return ''; }
            if (now === was) return '';
            was = now;
            return now ? 'down' : there(pad) ? 'up' : 'lost';
        },
    };
}

/** The right trigger or A as a meter that runs while it is held (disc golf). `ready`: it may be taken hold of; `on`: it runs. */
export function pullOf() {
    const aHold = holdOf('A');
    let by: '' | 'A' | 'RT' = '';
    return (pad: Gamepad | null, ready: boolean, on: boolean): '' | 'down' | 'up' | 'lost' => {
        const rt = pad?.buttons[BUTTON.RT]?.value ?? 0, a = ready || on ? aHold.look(pad) : (aHold.rest(), '');
        if (!by) {
            if (!ready || on || !(rt > 0.25 || a === 'down')) return '';
            by = a === 'down' ? 'A' : 'RT';
            return 'down';
        }
        // the controller is gone, or a menu or the game's bar has it: nobody let go
        if (!there(pad)) { by = ''; return 'lost'; }
        if (by === 'RT' ? rt >= 0.15 : !a && on) return '';
        by = '';
        return 'up';
    };
}

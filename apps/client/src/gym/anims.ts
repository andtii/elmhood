// What the others are told of somebody at the outdoor gym: a player's `anim`, as on a trampoline. The figure
// (pose.ts) is posed from this word alone, so everybody sees the same; nothing more is sent. Pure, tested.
import { GO, STATIONS, type Run } from './game.ts';

export const GYM = 'gym-';
export const isGym = (anim: string) => anim.startsWith(GYM);

/** How finely the plank's lean is told: so many steps each way. */
export const LEANS = 4;
/** How long one is up at the bar in a pull-up (s). */
const UP_FOR = 0.42;

/** The lean in 'gym-planka3' (−1..1), or 0. */
export const leanOf = (anim: string) => (anim.startsWith('gym-planka') ? (Number(anim.slice(10)) || 0) / LEANS : 0);

/** What the figure does now. `there`: it has come to its station's place (state.ts). */
export function animOf(g: Run, there: boolean): string {
    if (!there) return 'gym-hop';
    if (g.phase === 'over') return g.clock < 5 ? 'gym-cheer' : 'gym-ready';
    const id = STATIONS[g.station]!.id;
    if (g.phase === 'ready' && (id === 'racket' || id === 'planka' || id === 'burpee') && g.clock < (id === 'burpee' ? 9 : 1.8)) return 'gym-ready';
    if (g.phase === 'done') return id === 'racket' || id === 'hang' ? 'gym-hang' : 'gym-cheer';
    switch (id) {
        case 'racket': return g.clock - g.pulled < UP_FOR ? 'gym-pull' : 'gym-hang';
        case 'hang': return g.down > 0 ? 'gym-drop' : g.slip < 0 ? 'gym-slip-l' : g.slip > 0 ? 'gym-slip-r' : 'gym-hang';
        case 'planka': return g.down > 0 ? 'gym-flop' : `gym-planka${Math.round(g.tilt * LEANS)}`;
        case 'burpee': return g.held > 0 ? 'gym-floor' : g.leap > 0 ? (['gym-leap', 'gym-jump', 'gym-hop'] as const)[g.size]! : 'gym-ready';
    }
}
/** How much of the station is left (1..0). */
export const leftOf = (g: Run) => (g.phase === 'go' ? 1 - g.clock / GO : g.phase === 'ready' ? 1 : 0);

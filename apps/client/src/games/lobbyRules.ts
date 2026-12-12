// What a board's lobby says (Lobby.tsx): pure, tested.
import type { Board, GameInfo } from '@elmhood/protocol';

/** The course in a line: "9 hål · par 27 · 554 m" ('' for a board without holes). */
export function courseLine(b: Board): string {
    const h = b.holes ?? [];
    if (!h.length) return '';
    return `${h.length} hål · par ${h.reduce((s, x) => s + x.par, 0)} · ${h.reduce((s, x) => s + x.length, 0)} m`;
}

/** Whether `id` counts as ready in `g`: the host always is. */
export const isReady = (g: GameInfo, id: number) => id === g.host || (g.ready ?? []).includes(id);

/** How many in `g` are ready, and whether all are. */
export function readiness(g: GameInfo): { ready: number; all: boolean } {
    const ready = g.players.filter((id) => isReady(g, id)).length;
    return { ready, all: ready === g.players.length };
}

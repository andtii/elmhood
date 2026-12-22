// The graphics card can be taken from the page (a phone short of memory, or the browser behind
// another app for a while): everything on it is gone when the page gets it back. three.js puts back
// what the page still has; the tiles don't keep their vertices (letGo.ts) and draw themselves anew.

import { repaintAll } from '@elmhood/town-kit';

const all = new Set<() => Promise<void>>();

/** How often that has happened, and how many tiles are still at it. */
export const redrawn = { times: 0, busy: 0 };

/** `draw` runs when the page has got the graphics card back. Gives the way to stop it. */
export function onRedraw(draw: () => Promise<void>): () => void {
    all.add(draw);
    return () => { all.delete(draw); };
}

/** To call on the canvas' `webglcontextrestored`. */
export function redraw() {
    redrawn.times++;
    repaintAll();
    for (const draw of all) {
        redrawn.busy++;
        draw().catch((e) => console.error('drawing a tile anew:', e)).finally(() => { redrawn.busy--; });
    }
}

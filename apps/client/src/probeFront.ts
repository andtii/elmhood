// The part of window.__elmhood (probe.ts) that is there from the start, on the title screen: the
// rest of it comes with the game (Game.tsx), which loads when the player walks in. The browser
// check turns drawing off on a touch page before it presses the button.
import { PROBE } from './physics/debug.ts';

/** Whether frames are drawn (`draw`), and how to apply it to the mounted canvas (probe.ts). */
export const drawing = { on: true, apply: null as null | (() => void) };

/** `window.__elmhood`, made at once with `?probe=1`; probe.ts adds the game's hooks to it. */
export function probeHooks(): Record<string, unknown> | null {
    if (!PROBE) return null;
    const w = window as unknown as { __elmhood?: Record<string, unknown> };
    w.__elmhood ??= { draw: (on: boolean) => { drawing.on = on; drawing.apply?.(); } };
    return w.__elmhood;
}

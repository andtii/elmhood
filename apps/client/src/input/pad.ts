// The hand controller: which one is played with, its sticks, and presses of its buttons. Nothing else asks the
// browser for gamepads (pad.test.ts holds that). What the buttons do in town: buttons.ts.

/** A stick pushed this far, or a trigger, is somebody playing with it: a worn stick at rest may be some way off the middle. */
const USED = 0.5;

/** Whether anybody holds a button or a stick of it. */
export const inUse = (p: Gamepad) => p.buttons.some((b) => b.pressed || b.value > USED) || p.axes.slice(0, 4).some((v) => Math.abs(v) > USED);

/** Which of those there are is played with: the one before while it is there and no other is used instead. At first one
 *  whose buttons are where we take them to be: some keyboards and mice call themselves gamepads. */
export function pick(pads: readonly (Gamepad | null)[], before: number): number {
    const there = pads.map((p, i) => (p && p.connected !== false ? i : -1)).filter((i) => i >= 0);
    const now = there.includes(before) ? before : there.find((i) => pads[i]!.mapping === 'standard') ?? there[0] ?? -1;
    if (now >= 0 && inUse(pads[now]!)) return now;
    return there.find((i) => i !== now && inUse(pads[i]!)) ?? now;
}

let last = -1;
/** The gamepad one plays with, whichever slot it is in; null when there is none. */
export function gamepad(): Gamepad | null {
    if (typeof navigator === 'undefined' || !navigator.getGamepads) return null;
    const pads = [...navigator.getGamepads()];
    last = pick(pads, last);
    return pads[last] ?? null;
}

/** Presses: whether button `b` went down since it was last asked about. */
export function presses() {
    const was: boolean[] = [];
    return (pad: Gamepad, b: number) => { const now = !!pad.buttons[b]?.pressed, w = !!was[b]; was[b] = now; return now && !w; };
}

/** A stick: nothing near the middle. */
export const stick = (v: number) => Math.sign(v) * Math.max(0, Math.abs(v) - 0.12) / 0.88;
/** The same for steering: finer near the middle than at the edge. */
export const steerStick = (v: number) => { const k = stick(v); return Math.sign(k) * Math.abs(k) ** 1.35; };

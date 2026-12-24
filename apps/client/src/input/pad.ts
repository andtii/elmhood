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
/** The gamepad one plays with, whichever slot it is in; null when there is none. Only for what shows buttons to go
 *  between (focus.ts) and what asks what one plays with: the town and the games ask `gamepad`. */
export function rawPad(): Gamepad | null {
    if (typeof navigator === 'undefined' || !navigator.getGamepads) return null;
    const pads = [...navigator.getGamepads()];
    last = pick(pads, last);
    return pads[last] ?? null;
}

/** Whether a menu or a panel has the controller (focus.ts): `all` of it, or its `buttons` while one walks on. */
export const taken = { by: '' as '' | 'all' | 'buttons' };
let letGo = true;
export function take(by: typeof taken.by) { if (by) letGo = false; taken.by = by; }
/** The gamepad for the town and the games: nothing is pressed on it while a menu or a panel has it, nor afterwards
 *  until what was held there is let go. */
export function gamepad(): Gamepad | null {
    const pad = rawPad();
    if (!pad) { letGo = true; return null; }
    if (!taken.by && !letGo && !pad.buttons.some((b) => b.pressed)) letGo = true;
    if (letGo) return pad;
    return taken.by === 'buttons' ? { mapping: pad.mapping, axes: [pad.axes[0] ?? 0, pad.axes[1] ?? 0, 0, 0], buttons: [] as readonly GamepadButton[] } as unknown as Gamepad : null;
}

/** A picture one moves about in with a cross in its middle (the town map): what the controller does there (focus.ts). */
export const picture = { by: null as null | { pan(dx: number, dy: number): void; zoom(k: number): void; tap(): void } };

/** Presses: whether button `b` went down since it was last asked about. */
export function presses() {
    const was: boolean[] = [];
    return (pad: Gamepad, b: number) => { const now = !!pad.buttons[b]?.pressed, w = !!was[b]; was[b] = now; return now && !w; };
}

/** A stick: nothing near the middle. */
export const stick = (v: number) => Math.sign(v) * Math.max(0, Math.abs(v) - 0.12) / 0.88;
/** The same for steering: finer near the middle than at the edge. */
export const steerStick = (v: number) => { const k = stick(v); return Math.sign(k) * Math.abs(k) ** 1.35; };

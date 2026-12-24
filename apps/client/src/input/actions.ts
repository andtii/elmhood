// The keys (three's action map) and the hand controller as one, for what has names for what it does: the town
// (player/Player.tsx). The controller is looked at once a frame, before anybody asks.
import { useFrame } from '@sigx/three';
import { BUTTON, type Button } from './buttons.ts';
import { gamepad } from './pad.ts';

/** As the keys are read: before everything else in the frame. */
const FIRST = -1e6;
/** A stick nearer the middle than this is still. */
const STILL = 0.1;

/** The buttons and sticks as they are this frame, and what went down since the one before. */
export function padFrame() {
    const down: boolean[] = [], pressed: boolean[] = [], axes = [0, 0, 0, 0];
    return {
        axes,
        look(pad: Gamepad | null) {
            for (const b of Object.values(BUTTON)) {
                const now = (pad?.buttons[b]?.value ?? 0) > 0.5;
                pressed[b] = now && !down[b]; down[b] = now;
            }
            for (let i = 0; i < 4; i++) { const v = pad?.axes[i] ?? 0; axes[i] = Math.abs(v) < STILL ? 0 : v; }
        },
        isDown: (b: Button | undefined) => !!b && !!down[BUTTON[b]],
        justPressed: (b: Button | undefined) => !!b && !!pressed[BUTTON[b]],
    };
}

type Keys<A, X> = { isDown(a: A): boolean; justPressed(a: A): boolean; axis(x: X): number };
/** `keys` with the controller's `buttons` for the same actions. */
export function useActions<A extends string, X extends string>(keys: Keys<A, X>, buttons: { readonly [K in A]?: Button }) {
    const pad = padFrame();
    useFrame(() => pad.look(gamepad()), { priority: FIRST });
    return {
        axes: pad.axes,
        /** A button of the controller's, not the key that does the same. */
        button: pad.justPressed,
        axis: keys.axis,
        isDown: (a: A) => keys.isDown(a) || pad.isDown(buttons[a]),
        justPressed: (a: A) => keys.justPressed(a) || pad.justPressed(buttons[a]),
    };
}

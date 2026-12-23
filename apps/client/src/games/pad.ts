// A hand controller on a game's own card (the end of a frame, a list to choose from), when the game itself reads
// the controller: input/focus.ts' way of going between buttons, in `root`. Menus, panels, lobbies and the question
// before one leaves need none of this: input/focus.ts has them by itself.
import { BUTTON } from '../input/buttons.ts';
import { presses } from '../input/pad.ts';
import { watched } from '../version/watch.ts';

// (its own file, not in the game's first download: main.tsx has fetched it by the time there is a controller)
let focus: typeof import('../input/focus.ts') | null = null;
const load = watched(() => import('../input/focus.ts'));

/** `first`: a selector for the button one begins on. */
export function padNav(root: string, first: string) {
    const wanted = [first], pressed = presses();
    let m: ReturnType<NonNullable<typeof focus>['mover']> | null = null, way: ReturnType<NonNullable<typeof focus>['ways']> | null = null;
    return {
        /** Forget where one is (the card closed, or its buttons changed a lot). */
        reset() { m?.reset(); },
        /** Whether gamepad button `b` went down since the last call. */
        pressed,
        /** One look at the pad while the card is up; `close` on B. */
        step(pad: Gamepad, close: () => void) {
            if (!focus) void load().then((f) => { focus = f; }, () => {});
            else if (!m) { m = focus.mover(); way = focus.ways(); }
            const el = document.querySelector(root), to = way?.(pad, performance.now(), true), a = pressed(pad, BUTTON.A), b = pressed(pad, BUTTON.B);
            if (el && m) {
                m.stay(el);
                if (to) m.move(el, to, wanted);
                if (a) m.press(el, wanted);
            }
            if (b) close();
        },
    };
}

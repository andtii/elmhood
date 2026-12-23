// The gamepad in a full-screen games view (a game's lobby, the list of all games): the d-pad moves
// between its buttons, A presses, B closes. The first move (or A with nothing focused) lands on the
// view's main button (`first`, a selector).
import { BUTTON } from '../input/buttons.ts';
import { presses } from '../input/pad.ts';

export function padNav(root: string, first: string) {
    let idx = -1;
    const buttons = () => Array.from(document.querySelectorAll<HTMLButtonElement>(`${root} button:not(:disabled)`));
    const focus = (k: number) => {
        const list = buttons();
        if (!list.length) return;
        if (idx < 0 || idx >= list.length) idx = Math.max(0, list.findIndex((b) => b.matches(first)));
        else idx = (idx + k + list.length) % list.length;
        list.forEach((b, i) => b.classList.toggle('pad-focus', i === idx));
        list[idx]!.focus({ preventScroll: false });
        list[idx]!.scrollIntoView({ block: 'nearest' });
    };
    return {
        /** Forget the focus (the view closed, or its buttons changed a lot). */
        reset() { idx = -1; },
        /** Whether gamepad button `b` went down since the last call. */
        pressed: presses(),
        /** One look at the pad while the view is open; `close` on B. */
        step(pad: Gamepad, close: () => void) {
            const up = this.pressed(pad, BUTTON.Up) || this.pressed(pad, BUTTON.Left), down = this.pressed(pad, BUTTON.Down) || this.pressed(pad, BUTTON.Right);
            const a = this.pressed(pad, BUTTON.A), b = this.pressed(pad, BUTTON.B);
            if (up) focus(-1);
            if (down) focus(1);
            if (a) { if (idx < 0) focus(0); else buttons()[idx]?.click(); }
            if (b) close();
        },
    };
}

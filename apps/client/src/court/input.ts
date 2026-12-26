// What a player of a team match holds (innebandy, football, hockey: session.ts; the basketball match:
// basketmatch/session.ts): the keys, the mouse's buttons, the hand controller and the touch controls as one
// pad, and the listening while a match is on. Only one match is played at a time, so there is one of it.
import type { Pad } from '@elmhood/gamekit';
import { A, B, SPRINT } from '@elmhood/sports';
import { COURT, holds } from '../input/games.ts';
import { gamepad } from '../input/pad.ts';
import { touch } from '../touch/input.ts';
import { MOVE_KEYS, takesKey } from './sides.ts';

/** The held keys. */
export const keys = new Set<string>();
const mouse = new Set<number>();
/** The touch buttons (the HUDs, `hold`) write these. */
export const courtTouch = { a: false, b: false, sprint: false };

/** A touch button's handlers: held while the finger is on it. */
export const hold = (k: keyof typeof courtTouch) => ({
    onPointerDown: (e: Event) => { e.stopPropagation(); e.preventDefault(); courtTouch[k] = true; },
    onPointerUp: () => { courtTouch[k] = false; },
    onPointerCancel: () => { courtTouch[k] = false; },
    onPointerLeave: () => { courtTouch[k] = false; },
});

type Playing = { playing(): boolean; ended(): boolean; escape(): void; away(on: boolean): void };

/** Listens for a match, on or off; `m` says whether it is played or its end screen shows, and hears
 *  of Esc under that and of a hidden tab (which gets no frames: the computer plays for it). */
export function listener(m: Playing): (on: boolean) => void {
    /** In the capture phase, before the town's keys: the match's own keys stop here while it is played
     *  (E would open the emote wheel, K the wardrobe, J another lobby). A key let go always goes on, so
     *  nothing in town stays held. */
    function onKey(e: KeyboardEvent) {
        if (e.type === 'keyup') { keys.delete(e.code); return; }
        if (m.ended()) {
            // the end screen: Esc closes it, and a step (heard, but left to the town too) does
            if (e.code === 'Escape') { m.escape(); e.stopPropagation(); }
            else if (takesKey(e.code, e.target as HTMLElement | null, true, MOVE_KEYS)) keys.add(e.code);
            return;
        }
        if (!takesKey(e.code, e.target as HTMLElement | null, m.playing())) return;
        e.stopPropagation();
        keys.add(e.code);
    }
    function mouseAction(e: MouseEvent) {
        if (e.type === 'mouseup') { mouse.delete(e.button); return; }
        if (m.ended() || (e.target as HTMLElement)?.closest('button,input,a')) return;
        if (e.type === 'contextmenu') e.preventDefault();
        else mouse.add(e.button);
    }
    const onBlur = () => { keys.clear(); mouse.clear(); courtTouch.a = courtTouch.b = courtTouch.sprint = false; };
    const onShow = () => m.away(document.hidden);
    let listening = false;
    return (on) => {
        if (on === listening) return;
        listening = on;
        const event = on ? 'addEventListener' : 'removeEventListener';
        for (const kind of ['mousedown', 'mouseup', 'contextmenu']) window[event](kind, mouseAction as EventListener, true);
        for (const kind of ['keydown', 'keyup']) window[event](kind, onKey as EventListener, true);
        window[event]('blur', onBlur);
        document[event]('visibilitychange', onShow);
        if (!on) onBlur();
    };
}

/** Our pad now: the keys, the gamepad and the touch controls together. Screen right is the
 *  court's +x; up (W, the stick forward) is away from the camera, the court's -y. */
export function readPad(): Pad {
    const k = (...c: string[]) => c.some((x) => keys.has(x));
    let mx = (k('KeyD', 'ArrowRight') ? 1 : 0) - (k('KeyA', 'ArrowLeft') ? 1 : 0);
    let my = (k('KeyS', 'ArrowDown') ? 1 : 0) - (k('KeyW', 'ArrowUp') ? 1 : 0);
    let a = k('Space', 'KeyJ'), b = k('KeyE', 'KeyK'), sprint = k('ShiftLeft', 'ShiftRight');
    const gp = gamepad();
    if (gp) {
        const ax = gp.axes[0] ?? 0, ay = gp.axes[1] ?? 0;
        if (Math.hypot(ax, ay) > 0.2) { mx = ax; my = ay; }
        a ||= holds(gp, COURT.a); b ||= holds(gp, COURT.b); sprint ||= holds(gp, COURT.sprint);
    }
    if (Math.hypot(touch.moveX, touch.moveY) > 0.1) { mx = touch.moveX; my = -touch.moveY; }
    a ||= courtTouch.a || mouse.has(0); b ||= courtTouch.b || mouse.has(2); sprint ||= courtTouch.sprint || touch.run;
    const len = Math.hypot(mx, my);
    if (len > 1) { mx /= len; my /= len; }
    // to a hundredth, as it goes on the wire: what we move ahead with is what the server gets
    return { mx: Math.round(mx * 100) / 100, my: Math.round(my * 100) / 100, b: (a ? A : 0) | (b ? B : 0) | (sprint ? SPRINT : 0) };
}

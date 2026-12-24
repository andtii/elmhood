// The keys, a gamepad and touch, made into what the rider does (sim.ts: Input). A key is all or nothing,
// so the steering comes on over a moment: a tap is a small turn, held it goes all the way over.
import { BUTTON } from '../input/buttons.ts';
import { gamepad, steerStick } from '../input/pad.ts';
import { listen } from '../portalgame/controls.ts';
import { BERGET, holds } from '../input/games.ts';
import type { Input } from './sim.ts';

type Act = 'left' | 'right' | 'up' | 'down' | 'jump' | 'g1' | 'g2' | 'g3' | 'g4' | 'look';
export type Press = 'pause' | 'again' | 'top' | 'gear' | 'next' | 'go' | 'map';
const HOLD: Record<string, Act> = { KeyA: 'left', ArrowLeft: 'left', KeyD: 'right', ArrowRight: 'right', KeyW: 'up', ArrowUp: 'up', KeyS: 'down', ArrowDown: 'down', Space: 'jump', KeyJ: 'g1', KeyK: 'g2', KeyL: 'g3', KeyI: 'g4', Digit1: 'g1', Digit2: 'g2', Digit3: 'g3', Digit4: 'g4', ShiftLeft: 'g1', ShiftRight: 'g1', KeyQ: 'look', KeyC: 'look' };
const PRESS: Record<string, Press> = { Escape: 'pause', KeyP: 'pause', KeyR: 'again', KeyT: 'top', KeyG: 'gear', KeyN: 'next', KeyF: 'map', Enter: 'go' };
const PAD: [number, Press][] = [[BUTTON.Start, 'pause'], [BUTTON.Back, 'again'], [BUTTON.LB, 'gear']];

export function makeControls(on: (p: Press) => void) {
    const c = listen<Act, Press>({ hold: HOLD, press: PRESS, pad: PAD, on }), { held, touch } = c; let steer = 0;
    return {
        read(dt: number): Input {
            let x = c.axis('left', 'right'), y = c.axis('down', 'up'), jump = held.has('jump'), grab = held.has('g1') ? 1 : held.has('g2') ? 2 : held.has('g3') ? 3 : held.has('g4') ? 4 : 0, fine = false;
            const p = c.gamepad();
            if (p) {
                const b = (n: number) => !!p.buttons[n]?.pressed, ax = steerStick(p.axes[0] ?? 0), ay = p.axes[1] ?? 0;
                if (ax) { x = ax; fine = true; } if (Math.abs(ay) > 0.3) y = -ay;
                if (b(14)) x = -1; if (b(15)) x = 1;
                const rt = p.buttons[7]?.value ?? 0, lt = p.buttons[6]?.value ?? 0; if (rt > 0.1) y = rt; if (lt > 0.1) y = -lt;
                jump ||= holds(p, BERGET.jump); grab ||= holds(p, BERGET.g1) ? 1 : holds(p, BERGET.g2) ? 2 : holds(p, BERGET.g3) ? 3 : holds(p, BERGET.g4) ? 4 : 0;
            }
            if (touch.x || touch.y) { x = touch.x; y = Math.abs(touch.y) > 0.35 ? touch.y : 0; fine = true; }
            // quickly back, a little slower over
            const rate = fine ? 30 : x === 0 || x * steer < 0 ? 12 : 5.6; steer += Math.max(-rate * dt, Math.min(rate * dt, x - steer));
            return { steer: Math.max(-1, Math.min(1, steer)), lean: Math.max(-1, Math.min(1, y)), jump, grab };
        },
        /** Looking behind one: held down (on a gamepad the right stick, pressed or pulled back). */
        back() { const p = gamepad(); return held.has('look') || !!p && (!!p.buttons[11]?.pressed || (p.axes[3] ?? 0) > 0.6); },
        shake: c.shake,
        touchPad(into: HTMLElement) {
            const pad = c.touchPad(into, 'bg', [{ label: 'Titta bakåt', hold: 'look' }, { label: 'Grepp', hold: 'g1' }, { label: 'Hopp', hold: 'jump', big: true }]);
            // the look back stands by itself over the others, and only while something hunts one (berget.css)
            const look = pad.querySelector('button')!; look.className = 'bg-back'; pad.append(look);
        },
        clear: c.clear, close: c.close,
    };
}

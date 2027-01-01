// The keys, a gamepad and touch, made into what the rider does (sim.ts: Input). A key is all or nothing, so the steering
// comes on over a moment: a tap is a small turn, held it goes all the way over.
import { BUTTON } from '../input/buttons.ts';
import { BMX, holds } from '../input/games.ts';
import { steerStick } from '../input/pad.ts';
import { listen } from '../portalgame/controls.ts';
import type { Input } from './sim.ts';

type Act = 'left' | 'right' | 'up' | 'down' | 'jump' | 'whip' | 'bar' | 'hands';
export type Press = 'pause' | 'again' | 'go' | 'song';
const HOLD: Record<string, Act> = { KeyA: 'left', ArrowLeft: 'left', KeyD: 'right', ArrowRight: 'right', KeyW: 'up', ArrowUp: 'up', KeyS: 'down', ArrowDown: 'down', Space: 'jump', KeyJ: 'whip', KeyK: 'bar', KeyL: 'hands', Digit1: 'whip', Digit2: 'bar', Digit3: 'hands' };
const PRESS: Record<string, Press> = { Escape: 'pause', KeyP: 'pause', KeyR: 'again', KeyN: 'song', Enter: 'go' };
const PAD: [number, Press][] = [[BUTTON.Start, 'pause'], [BUTTON.Back, 'again']];

export function makeControls(on: (p: Press) => void) {
    const c = listen<Act, Press>({ hold: HOLD, press: PRESS, pad: PAD, on }), { held, touch } = c; let steer = 0;
    return {
        read(dt: number): Input {
            let x = c.axis('left', 'right'), y = c.axis('down', 'up'), jump = held.has('jump'), fine = false; let trick: Input['trick'] = held.has('whip') ? 'whip' : held.has('bar') ? 'bar' : held.has('hands') ? 'hands' : null; const p = c.gamepad();
            if (p) { const b = (n: number) => !!p.buttons[n]?.pressed, ax = steerStick(p.axes[0] ?? 0), ay = p.axes[1] ?? 0; if (ax) { x = ax; fine = true; } if (Math.abs(ay) > 0.3) y = -ay; if (b(14)) x = -1; if (b(15)) x = 1; if (b(12)) y = 1; if (b(13)) y = -1; const rt = p.buttons[7]?.value ?? 0, lt = p.buttons[6]?.value ?? 0; if (rt > 0.1) y = rt; if (lt > 0.1) y = -lt; jump ||= holds(p, BMX.jump); trick ||= holds(p, BMX.whip) ? 'whip' : holds(p, BMX.bar) ? 'bar' : holds(p, BMX.hands) ? 'hands' : null; }
            if (touch.x || touch.y) { x = Math.abs(touch.x) > 0.12 ? touch.x : 0; y = Math.abs(touch.y) > 0.3 ? touch.y : 0; fine = true; }
            const rate = fine ? 30 : x === 0 || x * steer < 0 ? 13 : 6.5; steer += Math.max(-rate * dt, Math.min(rate * dt, x - steer)); return { steer: Math.max(-1, Math.min(1, steer)), lean: Math.max(-1, Math.min(1, y)), jump, trick };
        },
        shake: c.shake, touchPad(into: HTMLElement) { c.touchPad(into, 'bx', [{ label: 'Whip', hold: 'whip' }, { label: 'Bar', hold: 'bar' }, { label: 'Utan händer', hold: 'hands' }, { label: 'Hopp', hold: 'jump', big: true }]); }, clear: c.clear, close: c.close,
    };
}

// What one plays with now: the keys and a mouse, a hand controller, or the fingers. It is what was used last, so it
// changes as one puts the one down and takes up the other. What the device is (device.ts) never changes.
import { signal } from 'sigx';
import { TOUCH } from '../device.ts';
import { gamepad, inUse } from './pad.ts';

export type By = 'keys' | 'pad' | 'touch';
export const playing = signal({ by: (TOUCH ? 'touch' : 'keys') as By });
const set = (by: By) => { if (playing.by !== by) playing.by = by; };

/** Listens to what is used, until the function it returns is called. The controller is looked at only while there is one. */
export function watchPlaying(): () => void {
    const key = () => set('keys');
    const pointer = (e: PointerEvent) => set(e.pointerType === 'touch' ? 'touch' : 'keys');
    // (a browser may tell of a mouse that hasn't moved)
    const moved = (e: PointerEvent) => { if (e.pointerType === 'mouse' && (e.movementX || e.movementY)) set('keys'); };
    let timer = 0;
    const look = () => { const p = gamepad(); if (!p) { clearInterval(timer); timer = 0; } else if (inUse(p)) set('pad'); };
    const come = () => { timer ||= window.setInterval(look, 100); };
    addEventListener('keydown', key, true); addEventListener('pointerdown', pointer, true); addEventListener('pointermove', moved, true);
    addEventListener('gamepadconnected', come);
    if (gamepad()) come();
    return () => {
        clearInterval(timer);
        removeEventListener('keydown', key, true); removeEventListener('pointerdown', pointer, true); removeEventListener('pointermove', moved, true);
        removeEventListener('gamepadconnected', come);
    };
}

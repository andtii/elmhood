// What one plays with now: the keys and a mouse, a hand controller, or the fingers. It is what was used last, so it
// changes as one puts the one down and takes up the other. What the device is (device.ts) never changes.
import { signal } from 'sigx';
import { TOUCH } from '../device.ts';
import { buttonName, isSony, type Shown } from './names.ts';
import { inUse, rawPad } from './pad.ts';

export type By = 'keys' | 'pad' | 'touch';
/** `sony`: a PlayStation controller, whose buttons have names of their own. */
export const playing = signal({ by: (TOUCH ? 'touch' : 'keys') as By, sony: false });
/** How the buttons and hints on screen are to be: a finger on a computer's screen, or a key on a tablet, changes nothing. */
export const hands = (): By => (playing.by === 'pad' ? 'pad' : TOUCH ? 'touch' : 'keys');
/** Whether one plays with the controls on the screen: not while a hand controller is used. */
export const fingers = () => hands() === 'touch';
/** A button of the controller one has, by the name on it. */
export const btn = (b: Shown) => buttonName(b, playing.sony);
/** What to say of how to do something, as one plays now. */
export const told = (t: Readonly<Record<By, string>>) => t[hands()];
/** It is played with this now. (The page's `data-by` is for what is drawn outside the HUD: a game's own touch controls.) */
export const plays = (by: By) => { if (playing.by !== by) playing.by = by; const d = document.documentElement.dataset; if (d.by !== by) d.by = by; };

/** The controller there is, looked at: whether it is what one plays with now, and whose names its buttons have. */
export function seen(p: Gamepad) {
    if (!inUse(p)) return;
    const s = isSony(p.id);
    if (playing.sony !== s) playing.sony = s;
    plays('pad');
}

/** Listens to what is used, until the function it returns is called. The controller is looked at only while there is one. */
export function watchPlaying(): () => void {
    const key = () => plays('keys');
    const pointer = (e: PointerEvent) => plays(e.pointerType === 'touch' ? 'touch' : 'keys');
    // (a browser may tell of a mouse that hasn't moved)
    const moved = (e: PointerEvent) => { if (e.pointerType === 'mouse' && (e.movementX || e.movementY)) plays('keys'); };
    let timer = 0;
    const look = () => { const p = rawPad(); if (p) seen(p); else { clearInterval(timer); timer = 0; } };
    const come = () => { timer ||= window.setInterval(look, 100); };
    addEventListener('keydown', key, true); addEventListener('pointerdown', pointer, true); addEventListener('pointermove', moved, true);
    addEventListener('gamepadconnected', come);
    if (rawPad()) come();
    return () => {
        clearInterval(timer);
        removeEventListener('keydown', key, true); removeEventListener('pointerdown', pointer, true); removeEventListener('pointermove', moved, true);
        removeEventListener('gamepadconnected', come);
    };
}

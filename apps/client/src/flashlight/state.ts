// The flashlight one turns on in the dark (Q, the gamepad's d-pad up, the button on touch, the menu):
// whether it is on, as this device remembers it, and whether it shines now. The others see it from
// `torch` in our state (net/net.ts).
import { signal } from 'sigx';
import { synth } from '../ambience/synth.ts';
import { light } from '../sky/materials.ts';
import { torch, torchWay } from '../sky/worldShading.ts';
import { load, save } from '../storage.ts';

const KEY = 'elmhood:flashlight';
/** As dark as this (light.night) it is of use: a little before the street lamps are at their full. */
export const DARK = 0.05;
/** Where it is held, from the feet: up, to the right and ahead (m). */
const UP = 1.05, RIGHT = 0.28, AHEAD = 0.3;

/** `on`: turned on (kept on this device); `dark`: it is dark enough to have one, so there is a button for it. */
export const flashlight = signal({ on: load(KEY) === '1', dark: false });

const { tone } = synth({ tone: 0.002, hiss: 0.002 });

/** On or off; by day nothing happens. */
export function toggleFlashlight() {
    if (!flashlight.dark) return;
    flashlight.on = !flashlight.on;
    save(KEY, flashlight.on ? '1' : null);
    tone(flashlight.on ? 1900 : 1300, 0.035, 0.05, 'square');
}

/** Whose light the one cone is (`torch.w`): the hand's, or the headlamps' of the car one drives. */
const HAND = 1, CAR = 2;
/** Whether ours shines now, for the figure's hand and the others. */
export const shining = () => torch.w === HAND;

/** Once a frame: the light from the hand of whoever stands at (x, y, z), the way they look. `may`: they have a hand free for it. */
export function shine(may: boolean, x: number, y: number, z: number, yaw: number, pitch: number): boolean {
    const dark = light.night > DARK;
    if (flashlight.dark !== dark) flashlight.dark = dark;
    if (!dark || !may || !flashlight.on) { torch.w = 0; return false; }
    const s = Math.sin(yaw), c = Math.cos(yaw), flat = Math.cos(pitch);
    torch.set(x + c * RIGHT - s * AHEAD, y + UP, z - s * RIGHT - c * AHEAD, HAND);
    torchWay.set(-s * flat, Math.sin(pitch), -c * flat);
    return true;
}

/** Where a car's headlamps are, from its middle: up and ahead (m), and how far down they point (radians): what is lit is the road, and what stands by it more faintly. */
const LAMPS_UP = 0.65, NOSE = 2.4, DIP = 0.05;
/** The headlamps of the car one drives, after `shine`: the same light, so there is never a patch to lay over the road, and signs, trees and people take it too. (x, y, z): its middle, on the road. */
export function headlamps(x: number, y: number, z: number, yaw: number, pitch: number) {
    if (light.night <= DARK) return;
    const s = Math.sin(yaw), c = Math.cos(yaw), down = pitch - DIP, flat = Math.cos(down);
    torch.set(x - s * NOSE, y + LAMPS_UP + Math.tan(pitch) * NOSE, z - c * NOSE, CAR);
    torchWay.set(-s * flat, Math.sin(down), -c * flat);
}

// The view from outside the bus or the train one sits in: whether it is on, and what the buttons and
// the fingers ask of it. rideCam.ts moves the camera; the sounds and the HUD read it here.
import { signal } from 'sigx';

/** `can`: one sits in something that has it ("Utsikt", V); `on`: the camera is outside. (In a train
 *  without an inside it is always on, and there is no button.) */
export const rideView = signal({ can: false, on: false });

/** For the player's next frame: how much two fingers or the wheel zoomed since the last (times as far). */
export const asked = { zoom: 1 };

/** Where the camera is while the view is on (world): what is heard from there (buses/sound.ts). */
export const eye = { x: 0, y: 0, z: 0 };

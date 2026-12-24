// What the HUD shows of the game at Vattentornet (glide/GlideHud.tsx), written by the player
// (glide/pilot.ts) a few times a second.
import { signal } from 'sigx';
import type { Gear } from './flight.ts';

/** `prompt`: what X does here; `gear`: what the player has on; `flying`: in the air with it out;
 *  `falling`: from the plane, before it is out; `lift`: riding up or down; `black`: 0..1 how dark the screen is (the lift's doors);
 *  `height`/`speed`: over the ground (m) and km/h, while flying; `floor`: m up the shaft. */
export const glideUi = signal({
    prompt: '' as '' | 'up' | 'down' | 'chute' | 'wings' | 'none',
    gear: '' as '' | Gear,
    flying: false,
    falling: false,
    lift: '' as '' | 'up' | 'down',
    black: 0,
    floor: 0,
    height: 0,
    /** over a lake */
    lake: false,
    speed: 0,
});

/** Out into the air where the player is (`up` m over it, for checks), facing `yaw`, at (vx, vz) m/s: a free fall and then the parachute. Whoever has them up there sets it. */
export const skyJump = { go: false, up: 0, yaw: 0, vx: 0, vz: 0 };

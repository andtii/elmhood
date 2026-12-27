// What riding a bicycle feels like, besides where it goes: what the wheels throw up and sound like on the ground they
// are on, and how the picture widens and leans with the speed. The board's own parts do the drawing and the sound.
import type { Object3D } from 'three';
import { surfaceAt } from '../ambience/town.ts';
import { holdAt } from '../mtb/trails.ts';
import { Contact } from '../skateboard/contact.ts';
import { boardSound } from '../skateboard/sound.ts';
import { environment } from '../sky/environment.ts';
import { genTileAt } from '../world/terrain.ts';
import { leanOf } from './ride.ts';

/** The picture is this much wider (degrees) at the most, from FROM m/s on, WIDER a m/s; it leans this much of the rider's own lean. */
const MOST = 11, FROM = 4.5, WIDER = 1.15, BANKS = 0.2;
export const lensOf = (v: number) => Math.min(MOST, Math.max(0, v - FROM) * WIDER);
export const bankOf = (v: number, rate: number) => leanOf(v, rate) * BANKS;

export class BikeFeel {
    private contact?: Contact;
    private lookIn = 0;

    /** Every frame: the wheels at (x, y, z), `v` m/s forward; `air`: off the ground. `into`: the scene. */
    frame(into: Object3D | null, dt: number, x: number, y: number, z: number, yaw: number, v: number, air: boolean) {
        this.lookIn -= dt;
        if (this.lookIn <= 0) {
            this.lookIn = 0.2;
            const t = genTileAt(x, z), snow = environment.snowCover ?? 0;
            boardSound.surface = holdAt(x, z) ? (snow > 0.35 ? 'snow' : 'gravel') : t ? surfaceAt(t, x, z, snow) : 'asphalt';
        }
        boardSound.on = boardSound.rush = true; boardSound.grinding = false;
        boardSound.v = Math.abs(v); boardSound.air = air;
        if (into) (this.contact ??= new Contact()).step(into, dt, x, y, z, yaw, air ? 0 : v, boardSound.surface, 'sb', false);
    }

    /** Off it. */
    stop() {
        this.contact?.dispose(); this.contact = undefined;
        boardSound.on = boardSound.air = boardSound.rush = false;
    }
}

import type { boardSound } from './sound.ts';
import type { Avatar } from '../player/avatar.ts';
import type { BoardKind } from './kinds.ts';
import { PLACES } from './parks.ts';

/** Each board's paint, by its id. */
export const designOf = (id: number) => PLACES.get(id)?.design ?? 0;


/** How high the deck's top is above the ground (m). */
export const DECK: Record<BoardKind, number> = { skate: 0.1, long: 0.11, kick: 0.09, bmx: 0.3 };
/** Half the board's length (m): its wheels or its nose and tail. */
export const HALF: Record<BoardKind, number> = { skate: 0.4, long: 0.5, kick: 0.34, bmx: 0.6 };
/** What the rider does, as others see it: from the anim (`sb…`) or, carrying it, the walk. */
export type BoardPose = { anim: string; tip: number; v: number; balance: number; contact?: typeof boardSound };

export const riding = (anim: string) => anim.startsWith('sb');
type Models = typeof import('./rig.ts');
let models: Models | undefined;
let loading: Promise<void> | undefined;

/** The first rack, loose board or rider in view loads the art and joints. */
export function nearBoards() {
    if (!models) loading ??= import('./rig.ts').then(m => { models = m; }).catch(e => { loading = undefined; console.warn(e); });
    return models;
}

export class RiddenBoard {
    static riding = riding;
    private rig?: InstanceType<Models['Rig']>;
    private rider?: Avatar;

    constructor(readonly id: number, readonly kind: BoardKind) { nearBoards(); }

    seat(rider: Avatar) {
        this.rider = rider;
        this.rig?.seat(rider);
    }

    update(dt: number, x: number, y: number, z: number, yaw: number, pose: BoardPose) {
        if (!this.rider) return;
        if (!this.rig) {
            const ready = nearBoards();
            if (!ready) {
                if (riding(pose.anim)) {
                    this.rider.group.position.set(x, y, z);
                    this.rider.group.rotation.y = yaw;
                }
                return;
            }
            this.rig = new ready.Rig(this.id, this.kind);
            this.rig.seat(this.rider);
        }
        this.rig.update(dt, x, y, z, yaw, pose);
    }

    dispose() { this.rig?.dispose(); this.rig = this.rider = undefined; }
}

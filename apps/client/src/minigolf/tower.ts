// Hole 2's water tower: the town's own Vattentornet (its tile's landmark.ts, the very model seen over
// the town), shrunk to fit under the cellar's ceiling and turned so its door faces the tee.
import { Group } from 'three';
import { landmarkLoaders } from '../world/tileIndex.ts';
import type { HoleFrame } from './build.ts';

/** How much smaller: its 65 m to the mast's tip become 2.7 m, its band about 0.36 m round. */
export const TOWER_SCALE = 0.042;
/** Which way the real door faces (degrees from x towards z, as its landmark.ts has it). */
const DOOR_DEG = -21;

/** The tower stood at (x, y) in the hole's frame; null if no tile has it. */
export async function towerCopy(f: HoleFrame, x: number, y: number): Promise<{ object: Group; dispose(): void } | null> {
    for (const load of landmarkLoaders.values()) {
        const { landmark } = await load();
        const built = landmark.build();
        if (built.object.name !== 'vattentornet') { built.dispose(); continue; }
        const inner = built.object;
        inner.position.set(-landmark.x, -landmark.y, -landmark.z);
        const outer = new Group();
        outer.name = 'bangolf-vattentornet';
        outer.add(inner);
        const [px, py, pz] = f.P(x, y, 0);
        outer.position.set(px, py, pz);
        outer.scale.setScalar(TOWER_SCALE);
        // the door towards the tee: back along the hole's forward
        outer.rotation.y = (DOOR_DEG * Math.PI) / 180 - Math.atan2(-f.fz, -f.fx);
        inner.traverse((o) => { o.castShadow = true; o.receiveShadow = true; });
        return { object: outer, dispose: built.dispose };
    }
    return null;
}

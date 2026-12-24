// Animals of one kind of the pets' models (models.ts), however many, in a draw call for each part: those that follow a player (Pets.tsx),
// the townsfolk's dogs (wildlife/dogs.ts) and the villas' cats (wildlife/Cats.tsx). Nothing is made before the first one is pushed.
import { MeshStandardMaterial, Vector3, type Color, type Group, type Matrix4 } from 'three';
import { breath, BREATH_SEEN, muzzleOf, type Lungs } from '../world/breath.ts';
import { Pool } from '../wildlife/pool.ts';
import { newParts, petModel, posePet, type Doing, type Pet } from './models.ts';

/** Lit as the wild animals are: the figures' two tones meet in a jagged edge on so few triangles.
 *  Lighter by so much as the town's tone mapping, which the figures go without, takes off a coat. */
const fur = new MeshStandardMaterial({ vertexColors: true, roughness: 0.95, metalness: 0 });
fur.defines!.NO_WEATHER = '';
fur.color.setScalar(1.45);

const parts = newParts(), mouth = new Vector3();

export class Drawn {
    private pools: Pool[] | null = null;
    constructor(private readonly kind: Pet, private readonly root: Group, private readonly room: number) {}
    /** One at `base` (its feet, heading and size), `d` m from the player, `t` s into its tail's going, `dt` s since the last picture. */
    push(a: Doing, base: Matrix4, t: number, tint: Color, lungs: Lungs, d: number, dt: number) {
        const m = petModel(this.kind);
        const pools = this.pools ??= [m.body, m.head, m.leg, ...(m.tail ? [m.tail] : [])].map((g, i) => new Pool(g, fur, this.root, i === 2 ? this.room * 4 : this.room, true));
        posePet(m, a, base, t, parts);
        if (breath.now > 0 && d < BREATH_SEEN) {
            const z = m.muzzle ??= muzzleOf(m.head), e = base.elements, k = Math.hypot(e[8]!, e[10]!) || 1;
            mouth.set(0, z.y, z.z).applyMatrix4(parts.head);
            breath.breathe(lungs, dt, 1.5, mouth.x, mouth.y, mouth.z, -e[8]! / k, -e[10]! / k, z.big * k);
        }
        pools[0]!.push(parts.body, tint); pools[1]!.push(parts.head, tint); pools[3]?.push(parts.tail, tint);
        for (const p of parts.legs) pools[2]!.push(p, tint);
    }
    /** `shadows`: whether they throw any. */
    flush(shadows = true) { if (this.pools) for (const p of this.pools) { p.mesh.castShadow = shadows; p.flush(); } }
    dispose() { if (this.pools) for (const p of this.pools) p.dispose(); this.pools = null; }
}

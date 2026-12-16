// Cheaper ways to draw the same picture, on trial: each priced against how it is drawn now, both in the
// same picture a moment apart, on whatever device the test runs on (the overlay's "Mät", `pnpm perf
// --gpu`). One computer's answer isn't another's: what saves on the owner's iPad is built in, and what
// doesn't goes, and its line here with it. Nothing of this is made before somebody runs the test.
import type { Mesh } from 'three';
import { surfaceMaterial } from '../world/ground/materials.ts';
import { lighterSleepers } from '../world/rail/trackMesh.ts';
import { labelOf } from './labels.ts';
import type { Part } from './parts.ts';

/** Each one's `off` puts in the new way; `times` as many looks as the other parts get. */
export const PAIRS: Part[] = [
    // (what the others are to be held against: how far from 0 the test lands when nothing differs)
    { name: 'kontroll, inget ändrat', pair: true, times: 3, off: () => () => {} },
    { name: 'sliprarna lättare', pair: true, times: 3, off: ({ scene }) => lighterSleepers(scene) },
    {
        // (on the very same material, whose programs three.js keeps: a material of its own would be drawn
        // at another time in the picture, by its id, and that costs or saves by itself)
        name: 'pölarna bara där det är plant', pair: true, times: 3, off: () => {
            const was = surfaceMaterial.defines, put = (defines: typeof was) => { surfaceMaterial.defines = defines; surfaceMaterial.needsUpdate = true; };
            put({ ...was, FEWER_PATCHES: '' });
            return () => put(was);
        },
    },
    {
        name: 'marken sist', pair: true, times: 3, off: ({ scene }) => {
            const ground: [Mesh, number][] = [];
            scene.traverse((o) => { if (/^tile: (terrain|ground-surfaces)$/.test(labelOf(o))) ground.push([o as Mesh, o.renderOrder]); });
            for (const [m] of ground) m.renderOrder = 1;
            return () => { for (const [m, order] of ground) m.renderOrder = order; };
        },
    },
];

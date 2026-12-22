// A dog, standing on y = 0 and facing -z: the townsfolk's on its lead (townsfolk/company.ts, one mesh)
// and the one that follows a player (pets/, its parts moving).
import { BoxGeometry, CapsuleGeometry, SphereGeometry, type BufferGeometry, type Color } from 'three';
import { painted } from '../world/painted.ts';

const INK = '#2E3A5C';
/** Where a leg hangs from: this far to either side, up, and before or behind the middle (m). */
export const DOG_LEG = { x: 0.07, y: 0.23, z: 0.15 };

/** `fur`, `dark` (the ears), `light` (the muzzle). */
export function dogParts(fur: Color | string, dark: Color | string, light: Color | string): Record<'body' | 'head' | 'tail', BufferGeometry[]> {
    return {
        body: [painted(new CapsuleGeometry(0.13, 0.32, 3, 8).rotateX(Math.PI / 2).translate(0, 0.33, 0), fur)],
        head: [
            painted(new SphereGeometry(0.125, 10, 8).translate(0, 0.5, -0.27), fur),
            painted(new SphereGeometry(0.06, 8, 6).scale(1, 0.8, 1.2).translate(0, 0.47, -0.39), light),
            painted(new SphereGeometry(0.025, 6, 5).translate(0, 0.49, -0.46), INK),
            ...[-1, 1].flatMap((s) => [
                painted(new SphereGeometry(0.018, 6, 5).translate(s * 0.055, 0.54, -0.375), INK),
                painted(new SphereGeometry(0.06, 8, 6).scale(0.6, 1.2, 0.4).rotateZ(s * 0.5).translate(s * 0.1, 0.59, -0.24), dark),
            ]),
        ],
        tail: [painted(new CapsuleGeometry(0.03, 0.14, 2, 6).rotateX(-0.7).translate(0, 0.45, 0.28), fur)],
    };
}

/** One leg, its top at the origin. */
export const dogLeg = (dark: Color | string) => painted(new BoxGeometry(0.06, 0.24, 0.06).translate(0, -0.11, 0), dark);

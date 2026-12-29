// A sign on a pole that points the way somewhere: a board out from the pole towards it, read from both sides (from behind it is
// the mirror of itself, so it points the same way).
import { CanvasTexture, Color, DoubleSide, Group, Mesh, MeshStandardMaterial, PlaneGeometry, SRGBColorSpace } from 'three';
import { MeshBuilder, standingBox } from '@elmhood/town-kit';

const STEEL = new Color('#a9aeb1');

/** Points along the group's +x: `w` metres long and half as high, its top at `top`. `paint` draws it, 512 × 256, the pole to the left.
 *  `posts`: the caller's material (vertex colours). */
export function arrowSign(o: { w: number; top: number }, posts: MeshStandardMaterial, paint: (d: CanvasRenderingContext2D) => void): Group {
    const c = document.createElement('canvas');
    c.width = 512; c.height = 256;
    paint(c.getContext('2d')!);
    const map = new CanvasTexture(c);
    map.colorSpace = SRGBColorSpace; map.anisotropy = 4;
    const group = new Group(), m = new MeshBuilder(), board = new Mesh(new PlaneGeometry(o.w, o.w / 2), new MeshStandardMaterial({ map, roughness: 0.6, side: DoubleSide }));
    board.position.set(o.w / 2 + 0.05, o.top - o.w / 4 - 0.04, 0);
    standingBox(m, 0, 0, -0.4, o.top, 0.032, 0.032, 1, 0, STEEL);
    const pole = new Mesh(m.geometry(), posts);
    board.castShadow = pole.castShadow = true;
    group.add(board, pole);
    return group;
}
/** How to turn it so it points from `at` to `to`. */
export const pointing = (at: readonly [number, number], to: readonly [number, number]) => Math.atan2(-(to[1] - at[1]), to[0] - at[0]);

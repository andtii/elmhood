// A painted board on two posts: the lit track's start, the foot of a trail.
import { type BufferGeometry, CanvasTexture, Color, Group, Mesh, MeshStandardMaterial, PlaneGeometry, SRGBColorSpace } from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { MeshBuilder, standingBox } from '@elmhood/town-kit';

const WOOD = new Color('#6b4a2f');

/**
 * The sign, its foot at the group's origin and its board facing ±z, the same to read from either side: `w` metres wide and half as
 * high, its middle at `y`, on posts `at` metres to either side that reach up to `top`. `paint`
 * draws the board, 512 × 256. `posts` is the caller's material.
 */
export function postSign(o: { w: number; y: number; at: number; top: number; /** how thick the posts are (m) */ thick?: number }, posts: MeshStandardMaterial, paint: (d: CanvasRenderingContext2D) => void): Group {
    const c = document.createElement('canvas');
    c.width = 512; c.height = 256;
    paint(c.getContext('2d')!);
    const map = new CanvasTexture(c);
    map.colorSpace = SRGBColorSpace;
    const group = new Group(), m = new MeshBuilder();
    const side = () => new PlaneGeometry(o.w, o.w / 2);
    const board = new Mesh(mergeGeometries([side(), side().rotateY(Math.PI)]), new MeshStandardMaterial({ map, roughness: 0.8 }));
    board.position.y = o.y;
    for (const u of [-o.at, o.at]) standingBox(m, u, 0, -0.3, o.top, o.thick ?? 0.05, o.thick ?? 0.05, 1, 0, WOOD);
    group.add(board, new Mesh(m.geometry(), posts));
    return group;
}

/** Takes a sign away and frees it, but for the posts' material. */
export function dropPostSign(s: Group) {
    s.removeFromParent();
    const [board, posts] = s.children as Mesh<BufferGeometry, MeshStandardMaterial>[];
    board.geometry.dispose(); posts.geometry.dispose();
    board.material.map!.dispose(); board.material.dispose();
}

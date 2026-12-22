// A painted board on two posts: the lit track's start, the foot of a trail.
import { CanvasTexture, Color, Group, Mesh, MeshStandardMaterial, PlaneGeometry, SRGBColorSpace } from 'three';
import { MeshBuilder, standingBox } from '@elmhood/town-kit';

const WOOD = new Color('#6b4a2f');

/**
 * The sign, its foot at the group's origin and its board facing +z, bare wood behind: `w` metres wide and half as
 * high, its middle at `y`, on posts `at` metres to either side that reach up to `top`. `paint`
 * draws the board, 512 × 256. `posts` is the caller's material.
 */
export function postSign(o: { w: number; y: number; at: number; top: number }, posts: MeshStandardMaterial, paint: (d: CanvasRenderingContext2D) => void): Group {
    const c = document.createElement('canvas');
    c.width = 512; c.height = 256;
    paint(c.getContext('2d')!);
    const map = new CanvasTexture(c);
    map.colorSpace = SRGBColorSpace;
    const group = new Group(), m = new MeshBuilder();
    const board = new Mesh(new PlaneGeometry(o.w, o.w / 2), new MeshStandardMaterial({ map, roughness: 0.8 }));
    board.position.y = o.y;
    for (const u of [-o.at, o.at]) standingBox(m, u, 0, -0.3, o.top, 0.05, 0.05, 1, 0, WOOD);
    // its back: seen through, what it says would be the wrong way round
    const x = o.w / 2, y0 = o.y - o.w / 4, y1 = o.y + o.w / 4;
    m.quad([x, y0, 0], [-x, y0, 0], [-x, y1, 0], [x, y1, 0], WOOD, [0, 0, -1]);
    group.add(board, new Mesh(m.geometry(), posts));
    return group;
}

/** Takes a sign away and frees it, but for the posts' material. */
export function dropPostSign(s: Group) {
    s.removeFromParent();
    const [board, posts] = s.children as Mesh<PlaneGeometry, MeshStandardMaterial>[];
    board.geometry.dispose(); posts.geometry.dispose();
    board.material.map!.dispose(); board.material.dispose();
}

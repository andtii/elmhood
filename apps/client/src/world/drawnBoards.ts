// Boards with something painted on them (a map, a hole's sign, an information board): each drawn
// on a canvas, all of a thing's in one texture and one mesh, so one draw call. With `lit` they are
// lit from behind at night, so one can read them.
import { BufferGeometry, CanvasTexture, Color, DoubleSide, Float32BufferAttribute, Mesh, MeshStandardMaterial, SRGBColorSpace } from 'three';
import type { V3 } from '@elmhood/town-kit';
import { lampMap } from '../sky/worldShading.ts';

/** A flat board: its bottom-left and bottom-right corner as seen from the front, its height, pixels
 *  per metre, and what is painted on it (`w` × `h` pixels, the origin at its top left). */
export type DrawnBoard = { from: V3; to: V3; h: number; ppm?: number; draw: (c: CanvasRenderingContext2D, w: number, h: number) => void };

const widthOf = (b: DrawnBoard) => Math.hypot(b.to[0] - b.from[0], b.to[2] - b.from[2]);
/** Between two boards in the texture, so neither's colours reach the other from afar (pixels). */
const GAP = 8;

/** Where each board lies in their common texture: in rows at most `most` pixels wide. Pure, tested. */
export function layOut(sizes: readonly (readonly [number, number])[], most = 2048): { at: [number, number][]; w: number; h: number } {
    const at: [number, number][] = [];
    let x = 0, y = 0, row = 0, w = 0;
    for (const [bw, bh] of sizes) {
        if (x > 0 && x + bw > most) { x = 0; y += row + GAP; row = 0; }
        at.push([x, y]);
        w = Math.max(w, x + bw); row = Math.max(row, bh); x += bw + GAP;
    }
    return { at, w, h: y + row };
}

/** The boards as one mesh, or null without any; `repaint` draws them again. */
export function drawnBoards(boards: DrawnBoard[], lit: boolean): { mesh: Mesh; repaint(): void; dispose(): void } | null {
    if (!boards.length || typeof document === 'undefined') return null;
    const sizes = boards.map((b): [number, number] => {
        const w = widthOf(b), ppm = b.ppm ?? Math.min(400, 1024 / w, 512 / b.h);
        return [Math.round(w * ppm), Math.round(b.h * ppm)];
    });
    const { at, w, h } = layOut(sizes);
    const canvas = document.createElement('canvas');
    canvas.width = w; canvas.height = h;
    const paint = () => {
        const c = canvas.getContext('2d');
        if (!c) return;
        boards.forEach((b, i) => {
            const [bw, bh] = sizes[i]!;
            c.save();
            c.translate(...at[i]!);
            c.beginPath(); c.rect(0, 0, bw, bh); c.clip();
            b.draw(c, bw, bh);
            c.restore();
        });
    };
    paint();
    const tex = new CanvasTexture(canvas);
    tex.colorSpace = SRGBColorSpace;
    tex.anisotropy = 4;
    const pos: number[] = [], uv: number[] = [], index: number[] = [];
    boards.forEach((b, i) => {
        const { from: a, to: e } = b, [x, y] = at[i]!, [bw, bh] = sizes[i]!, k = i * 4;
        pos.push(a[0], a[1], a[2], e[0], e[1], e[2], e[0], e[1] + b.h, e[2], a[0], a[1] + b.h, a[2]);
        const u0 = x / w, u1 = (x + bw) / w, v1 = 1 - y / h, v0 = 1 - (y + bh) / h;
        uv.push(u0, v0, u1, v0, u1, v1, u0, v1);
        index.push(k, k + 1, k + 2, k, k + 2, k + 3);
    });
    const geo = new BufferGeometry();
    geo.setAttribute('position', new Float32BufferAttribute(pos, 3));
    geo.setAttribute('uv', new Float32BufferAttribute(uv, 2));
    geo.setIndex(index);
    geo.computeVertexNormals();
    const mat = new MeshStandardMaterial({ map: tex, roughness: 0.8, side: DoubleSide, polygonOffset: true, polygonOffsetFactor: -2 });
    const mesh = new Mesh(geo, mat);
    mesh.receiveShadow = true;
    if (lit) {
        mat.emissiveMap = tex;
        mat.emissive = new Color(1, 1, 1);
        mat.emissiveIntensity = 0;
        mesh.onBeforeRender = () => { mat.emissiveIntensity = 0.75 * lampMap.w; };
    }
    return { mesh, repaint() { paint(); tex.needsUpdate = true; }, dispose() { geo.dispose(); mat.dispose(); tex.dispose(); } };
}

// Making a mid block from its bytes: decode, mesh, and its picture as an ImageBitmap. Runs in the
// mid worker (mid.worker.ts), or on the spot where there is none (midWorker.ts).
import { decodeMid } from './format.ts';
import { midGround, midSolids, type MidMesh, type MidOptions } from './mesh.ts';
import { FAR_WATER, recolour, WATER_CLASS } from './palette.ts';

export type MidJob = { url: string; mesh: MidOptions };
export type MidWork = { bx: number; by: number; size: number; cells: number; ground: MidMesh; solids: MidMesh; picture: ImageBitmap | null };

export async function workMid({ url, mesh: o }: MidJob): Promise<MidWork> {
    const res = await fetch(url);
    if (!res.ok) throw new Error(`${url}: ${res.status}`);
    const b = decodeMid(new Uint8Array(await res.arrayBuffer()));
    let picture: ImageBitmap | null = null;
    try {
        // north up as a texture without flipping (WebGL never flips an ImageBitmap)
        picture = await createImageBitmap(new Blob([recolour(b.png, WATER_CLASS, FAR_WATER) as BlobPart], { type: 'image/png' }), { imageOrientation: 'flipY' });
    } catch { /* no picture: the ground is drawn plain */ }
    return { bx: b.bx, by: b.by, size: b.size, cells: b.cells, ground: midGround(b, o), solids: midSolids(b, o), picture };
}

/** What can be handed over without a copy. */
export function buffersOfMid(w: MidWork): Transferable[] {
    const out: Transferable[] = [];
    for (const m of [w.ground, w.solids]) for (const a of [m.pos, m.cell, m.index, m.normal, m.uv, m.col]) if (a) out.push(a.buffer);
    if (w.picture) out.push(w.picture);
    return out;
}

// Puts up the houses of one square kilometre with town-kit, as the town itself does it, off the page's own thread.
import { Color } from 'three';
import { MeshBuilder, addBuilding, type GenBuilding } from '@elmhood/town-kit';
import type { LandHouse } from './landFile.ts';

export type HousesJob = { id: number; x: number; z: number; houses: LandHouse[] };
export type HousesMade = { id: number; index: Uint32Array | Uint16Array | null; attrs: Record<string, { a: ArrayLike<number> & ArrayBufferView; n: number; norm: boolean; half: boolean }>; verts: number };

self.onmessage = (e: MessageEvent<HousesJob>) => {
    const { id, x, z, houses } = e.data, m = new MeshBuilder();
    for (const h of houses) {
        const b: GenBuilding = { id: `f${h.o[0]}_${h.o[1]}`, kind: h.k, footprint: Array.from({ length: h.p.length / 2 }, (_, i) => [h.o[0] - x + h.p[i * 2]! / 100, h.o[1] - z + h.p[i * 2 + 1]! / 100]), base: h.b / 100, ground: h.g / 100, height: h.h / 100, levels: h.l, roof: { shape: h.r, height: h.rh / 100, ...(h.ra !== undefined ? { ridge: h.ra } : {}) }, heightSource: 'default', rect: 1, obb: { cx: h.o[0] - x, cz: h.o[1] - z, angle: h.o[2], len: h.o[3], wid: h.o[4] }, area: h.a } as unknown as GenBuilding;
        try { addBuilding(m, b, { wallColour: new Color(h.wall), roofColour: new Color(h.roof) }); } catch { /* a ring town-kit can't roof: left out */ }
    }
    const g = m.geometry(), attrs: HousesMade['attrs'] = {}, give: Transferable[] = [];
    for (const [k, a] of Object.entries(g.attributes)) { const v = a.array as Float32Array; attrs[k] = { a: v, n: a.itemSize, norm: a.normalized, half: (a as { isFloat16BufferAttribute?: boolean }).isFloat16BufferAttribute === true }; give.push(v.buffer as ArrayBuffer); }
    const index = g.index ? (g.index.array as Uint32Array) : null; if (index) give.push(index.buffer as ArrayBuffer);
    (self as unknown as Worker).postMessage({ id, index, attrs, verts: g.getAttribute('position').count } satisfies HousesMade, [...new Set(give)]);
};

import { describe, expect, it } from 'vitest';
import { MID, MID_N, decodeMid, encodeMid, midOf, parseMidId, midId, subOf, type MidBlock, type MidBuilding } from './format.ts';
import { LEAF_ROOM, midGround, midSolids, SINK, WALL, WALL_DOWN, type MidMesh } from './mesh.ts';

const n = MID_N;
function block(over: Partial<MidBlock> = {}): MidBlock {
    const heights = new Float32Array(n * n);
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) heights[j * n + i] = 140 + i * 0.1 + j * 0.05;
    return { bx: 0, by: 0, n, size: MID, subs: 4, cells: 0xffff, heights, forest: new Uint8Array((n - 1) * (n - 1)), buildings: [], png: new Uint8Array([1, 2, 3]), ...over };
}
const house = (over: Partial<MidBuilding> = {}): MidBuilding => ({ cx: 125, cz: -875, angle: 0.3, len: 12, wid: 8, base: 150, height: 5, roofH: 3, roof: 1, rgb: [142, 43, 34], ...over });

/** Each triangle's normal and middle. */
function tris(m: MidMesh) {
    const p = m.pos, out: { n: number[]; c: number[] }[] = [];
    for (let t = 0; t < m.index.length; t += 3) {
        const [a, b, c] = [m.index[t]!, m.index[t + 1]!, m.index[t + 2]!].map((k) => [p[k * 3]!, p[k * 3 + 1]!, p[k * 3 + 2]!]);
        const u = [b![0]! - a![0]!, b![1]! - a![1]!, b![2]! - a![2]!], v = [c![0]! - a![0]!, c![1]! - a![1]!, c![2]! - a![2]!];
        const nn = [u[1]! * v[2]! - u[2]! * v[1]!, u[2]! * v[0]! - u[0]! * v[2]!, u[0]! * v[1]! - u[1]! * v[0]!];
        const l = Math.hypot(nn[0]!, nn[1]!, nn[2]!) || 1;
        out.push({ n: nn.map((x) => x / l), c: [0, 1, 2].map((k) => (a![k]! + b![k]! + c![k]!) / 3) });
    }
    return out;
}

describe('mid blocks', () => {
    it('name and place blocks as tiles are placed, four by four', () => {
        expect(midOf(10, -10)).toEqual({ bx: 0, by: 0 });
        expect(midOf(-1, 1)).toEqual({ bx: -1, by: -1 });
        expect(parseMidId(midId(-9, 19))).toEqual({ bx: -9, by: 19 });
        // tile 0_3 is the north-west sub-tile of block 0_0, tile 3_0 the south-east one
        expect(subOf(0, 0, 0, 3)).toBe(0);
        expect(subOf(0, 0, 3, 0)).toBe(15);
        expect(subOf(-1, -1, -4, -1)).toBe(0);
    });

    it('come back from bytes as they went in (heights to a few mm)', () => {
        const b = block({ bx: -3, by: 7, cells: 0b1010, buildings: [house()] });
        const far = decodeMid(encodeMid({ ...b, size: 5000, subs: 5, cells: 1 << 24 }));
        expect([far.size, far.subs, far.cells]).toEqual([5000, 5, 1 << 24]);
        b.forest[5] = 200;
        const back = decodeMid(encodeMid(b));
        expect(back.bx).toBe(-3); expect(back.by).toBe(7); expect(back.cells).toBe(0b1010);
        for (let k = 0; k < n * n; k++) expect(Math.abs(back.heights[k]! - b.heights[k]!)).toBeLessThan(0.005);
        expect(back.forest[5]).toBe(200);
        expect(back.buildings[0]!.roof).toBe(1);
        expect(back.buildings[0]!.rgb).toEqual([142, 43, 34]);
        expect(back.buildings[0]!.len).toBeCloseTo(12, 4);
        expect([...back.png]).toEqual([1, 2, 3]);
    });

    it('make the ground face up, a little under the true ground, with skirts', () => {
        const g = midGround(block(), { stride: 1 });
        const ts = tris(g);
        const up = ts.filter((t) => Math.abs(t.n[1]!) > 1e-4);
        expect(up.every((t) => t.n[1]! > 0)).toBe(true);
        // 16 sub-tiles of 10 x 10 cells, two triangles each, and 4 skirts of 10 quads
        expect(up.length).toBe(16 * 200);
        expect(ts.length).toBe(16 * (200 + 80));
        expect(g.pos[1]).toBeCloseTo(140 - SINK, 4);
        expect(g.uv!.length / 2).toBe(g.pos.length / 3);
        expect(g.cell.length).toBe(g.pos.length / 3);
    });

    it('make skirts face out of their sub-tile', () => {
        const ts = tris(midGround(block({ cells: 1 }), { stride: 1 })).filter((t) => Math.abs(t.n[1]!) < 1e-4);
        expect(ts.length).toBe(80);
        for (const t of ts) {
            const out = [t.c[0]! - 125, t.c[2]! - 125];
            expect(t.n[0]! * out[0]! + t.n[2]! * out[1]!).toBeGreaterThan(0);
        }
    });

    it('leave out sub-tiles without a tile, and take a coarser grid on phones', () => {
        const g = midGround(block({ cells: 0b11 }), { stride: 2 });
        expect(new Set(g.cell)).toEqual(new Set([0, 1]));
        expect(tris(g).filter((t) => Math.abs(t.n[1]!) > 1e-4).length).toBe(2 * 50);
    });

    it('say of a wood how much of it sheds its leaves, and still which sub-tile it is in; of a house nothing', () => {
        const forest = new Uint8Array((n - 1) * (n - 1)).fill(255), wood = midSolids(block({ forest }), { stride: 1 }), share = (c: number) => (c - Math.floor(c)) / LEAF_ROOM;
        let wrong = 0, whole = 0, crowns = 0;
        for (let k = 0; k < wood.cell.length; k++) {
            const c = wood.cell[k]!, x = Math.floor(wood.pos[k * 3]! / 250), z = Math.floor(wood.pos[k * 3 + 2]! / 250), s = share(c);
            // (as the shader has it; a crown may reach a few metres over the edge)
            if (Math.floor(c + 0.5) !== z * 4 + x && Math.min(...[0, 2].map((i) => { const v = wood.pos[k * 3 + i]! % 250; return Math.min(v, 250 - v); })) > 8) wrong++;
            if (s < 0.01 || s > 0.99) { crowns++; if (s > 0.99) whole++; }
        }
        expect(wrong).toBe(0);
        // about as many crowns as there are leafy trees in the forest's mix
        expect(whole / crowns).toBeGreaterThan(0.22); expect(whole / crowns).toBeLessThan(0.38);
        expect(midSolids(block({ buildings: [house()] }), { stride: 1 }).cell.every((c) => share(c) === 0)).toBe(true);
    });

    it('are read by a page from before too: a further box of a building is half a turn of itself, and a tint nobody knows is none', () => {
        const bytes = encodeMid(block({ buildings: [house({ tint: 3 }), house({ cx: 140, more: true, tint: 3 })] })), back = decodeMid(bytes).buildings;
        expect(back.map((b) => [!!b.more, b.len, b.wid, b.tint])).toEqual([[false, 12, 8, 3], [true, 12, 8, 3]]);
        // (as the page before draws it: the lengths as they stand in the bytes)
        const drawn = (l: MidBuilding) => { const m = midSolids(block({ buildings: [l] }), { stride: 1 }); return Array.from({ length: m.pos.length / 3 }, (_, k) => [0, 1, 2].map((j) => m.pos[3 * k + j]!.toFixed(2)).join()).sort(); };
        expect(drawn(house({ len: -12, wid: -8 }))).toEqual(drawn(house()));
        const at = bytes.length - 4 - block().png.length - 8;
        bytes[at] = 1 + 4 * 40;
        expect(decodeMid(bytes).buildings[0]!.tint).toBeUndefined();
        expect(() => midSolids(decodeMid(bytes), { stride: 1 })).not.toThrow();
    });
    it('build houses with walls facing out and roofs facing up', () => {
        for (const roof of [0, 1, 2]) {
            const m = midSolids(block({ buildings: [house({ roof, roofH: roof ? 3 : 0 })] }), { stride: 1 });
            const ts = tris(m);
            expect(m.col!.length).toBe(m.pos.length);
            const mx = 125, mz = 1000 - 875;   // the house's middle in the block's frame
            for (const t of ts) {
                if (t.n[1]! > 1e-4) continue;   // roofs and slopes
                if (Math.abs(t.n[1]!) <= 1e-4) expect(t.n[0]! * (t.c[0]! - mx) + t.n[2]! * (t.c[2]! - mz)).toBeGreaterThan(0);
                else throw new Error(`roof ${roof}: a face looks down`);
            }
            expect(Math.max(...[...m.pos].filter((_, k) => k % 3 === 1))).toBeCloseTo(roof ? 158 : 155, 3);
        }
    });

    it('raise a canopy over forest, facing up and out, and none over open land', () => {
        const b = block();
        expect(midSolids(b, { stride: 1 }).index.length).toBe(0);
        b.forest[0] = 255;   // the north-west cell
        const ts = tris(midSolids(b, { stride: 1 }));
        // its top with two crowns on it, its four sides, and tree tops over each side's edge
        expect(ts.length).toBe(2 + 2 * 3 + 4 * 2 + 4 * 4);
        expect(ts.filter((t) => Math.abs(t.n[1]!) > 1e-4).every((t) => t.n[1]! > 0)).toBe(true);
        for (const t of ts.filter((t) => Math.abs(t.n[1]!) <= 1e-4)) expect(t.n[0]! * (t.c[0]! - 12.5) + t.n[2]! * (t.c[2]! - 12.5)).toBeGreaterThan(0);
    });

    it('leave out buildings smaller than asked', () => {
        const b = block({ buildings: [house(), house({ len: 20, wid: 12 })] });
        expect(midSolids(b, { stride: 1, minArea: 160 }).index.length).toBeLessThan(midSolids(b, { stride: 1 }).index.length);
        expect(midSolids(b, { stride: 1, minArea: 1000 }).index.length).toBe(0);
    });

    it('put a building in the sub-tile its middle is in', () => {
        const m = midSolids(block({ buildings: [house({ cx: 900, cz: -100 })] }), { stride: 1 });
        expect(new Set(m.cell)).toEqual(new Set([15]));
        expect(midSolids(block({ cells: 1, buildings: [house({ cx: 900, cz: -100 })] }), { stride: 1 }).index.length).toBe(0);
    });

    it('mesh a far block of 400 tiles: 100 m apart, no skirts, lower', () => {
        const far = block({ n: 101, size: 5000, subs: 20, cells: 0xffffffff, heights: new Float32Array(101 * 101).fill(150), forest: new Uint8Array(100 * 100) });
        const g = midGround(far, { stride: 2, sink: 1.5, skirts: false });
        expect(new Set(g.cell).size).toBe(400);
        expect(g.index.length / 3).toBe(400 * 18);
        expect(g.pos[1]).toBeCloseTo(148.5, 4);
        // a wall on one edge of one of them: three quads facing out of it, down under any lake
        const walls = new Uint8Array(400); walls[21] = WALL.e;
        const h = midGround(far, { stride: 2, sink: 1.5, skirts: false, walls }), side = tris(h).filter((t) => Math.abs(t.n[1]!) < 1e-4);
        expect(h.index.length / 3).toBe(400 * 18 + 6);
        expect(side.every((t) => t.n[0]! > 0.99 && t.c[0] === 500 && t.c[2]! > 250 && t.c[2]! < 500)).toBe(true);
        expect(Math.min(...h.pos.filter((_, k) => k % 3 === 1))).toBeCloseTo(148.5 - WALL_DOWN, 4);
    });

    it('mesh a far block of 5 km in 5 x 5 sub-cells of 1 km', () => {
        const far = block({ n: 101, size: 5000, subs: 5, cells: (1 << 25) - 1, heights: new Float32Array(101 * 101).fill(150), forest: new Uint8Array(100 * 100) });
        const g = midGround(far, { stride: 2 });
        expect(new Set(g.cell).size).toBe(25);
        // 25 sub-cells of 10 x 10 quads (100 m on a phone) and their skirts
        expect(g.index.length / 3).toBe(25 * (200 + 80));
        expect(Math.max(...[...g.pos].filter((_, k) => k % 3 === 0))).toBe(5000);
        const s = midSolids({ ...far, buildings: [house({ cx: 4500, cz: -4500 })] }, { stride: 2 });
        expect(new Set(s.cell)).toEqual(new Set([4]));
    });
});

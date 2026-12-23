// No hand-made building has two colours in one plane where one sees it (samePlane.ts): it flickers. Nor a window behind the
// face of its own wall (hiddenGlass.ts): a frame round bare wall. One test, as making them all takes a quarter of a minute.
import { expect, it, vi } from 'vitest';
import { render } from 'sigx';
import { readFileSync } from 'node:fs';
import { Color } from 'three';
import { FacadeStyle, LocalFrame, MeshBuilder, Wall, type GenBuilding } from '@elmhood/town-kit';
import type { BuildingDetailProps } from './detail.ts';
import { hiddenGlass, type Tri } from './hiddenGlass.ts';
import { clashes, facesOf, type Face } from './samePlane.ts';
import { runSlots } from './slots.ts';

/** So little of it isn't seen (m2, a building). */
const LEAST = 0.1;
/** Those that had it when this was first looked at (issue #840), or when it began to look at
 *  ledges from the side too, until their tiles are gone through: lay the one 2 cm or more over the other, then take it
 *  off the list. None may be added. */
const STILL = new Set(`
    w376894943 w378370310 w552873167 w554354779 w260626004 w378370238 w554354777 w554354778
    w1408877541 w378370234 w554354785 w554354786 w552873179 w1409627121 w552162735 w554354781`.trim().split(/\s+/));
/** Those with a window behind their wall's face when that was first looked at (December 2026), until their tiles are put
 *  right: draw the gable with the wall's own `gable` or `plainGable`, which leave the openings. None may be added. */
const BLIND = new Set(`
    w1409627121 w378370256 w552878039 w378370266 w555555365 w555555376 w555555377 w555555378 w555555380 w555555382
    w555555383 w555555385 w554354772 w555563745 w438027514`.trim().split(/\s+/));
/** These want the whole game round them (a hall, an arcade), so they aren't built here. */
const NOT_ALONE = new Set(['w50062075', 'w552878075', 'w50059521', 'w555555387', 'w368690259', 'w1408926450']);

it('finds a trim laid in its wall, not one laid on it, nor what nobody sees', () => {
    const wall = (z: number, x0: number, x1: number, colour: string) => { const m = new MeshBuilder(); m.quad([x0, 0, z], [x1, 0, z], [x1, 3, z], [x0, 3, z], new Color(colour), [0, 0, 1]); return facesOf(m.pos, m.col); };
    const red = wall(0, 0, 10, '#8a2020');
    const m2 = (l: Face[]) => clashes(l).reduce((s, c) => s + c.area, 0);
    expect(m2([...red, ...wall(0, 0, 0.5, '#f0e0b0')])).toBeCloseTo(1.5, 3);
    expect(m2([...red, ...wall(0.02, 0, 0.5, '#f0e0b0')])).toBe(0);
    expect(m2([...red, ...wall(0, 0, 0.5, '#8a2020')])).toBe(0);
    expect(m2([...red, ...wall(0, 0, 0.5, '#f0e0b0'), ...wall(0.5, -20, 20, '#ffffff')])).toBe(0);
    // a ledge under an eave is seen from the side
    const flat = (y: number, z1: number, colour: string) => { const m = new MeshBuilder(); m.quad([0, y, 0], [2, y, 0], [2, y, z1], [0, y, z1], new Color(colour), [0, 1, 0]); return facesOf(m.pos, m.col); };
    expect(m2([...flat(1, 0.1, '#efeee9'), ...flat(1, 0.1, '#9ea3a8'), ...flat(3, 0.6, '#ffffff')])).toBeCloseTo(0.2, 3);
    expect(m2([...flat(1, 0.1, '#efeee9'), ...flat(1.02, 0.1, '#9ea3a8'), ...flat(3, 0.6, '#ffffff')])).toBe(0);
    // half a degree apart and a metre and a half from each other, far from the origin, with the same n · x: not one plane
    const turned = (x: number, z: number, deg: number, colour: string) => { const m = new MeshBuilder(), c = Math.cos(deg * Math.PI / 180), n = Math.sin(deg * Math.PI / 180); m.quad([x - n, 0, z + c], [x + n, 0, z - c], [x + n, 3, z - c], [x - n, 3, z + c], new Color(colour), [c, 0, n]); return facesOf(m.pos, m.col); };
    const half = Math.PI / 360, near = turned(200, 172, 0, '#8a2020'), far = turned((200 - Math.sin(half) * 172) / Math.cos(half), 172, 0.5, '#f0e0b0');
    expect(m2([...near, ...far])).toBe(0);
});

/** The triangles of a build that are panes, and the others. */
function sorted(m: MeshBuilder): [Tri[], Tri[]] {
    const panes: Tri[] = [], rest: Tri[] = [];
    for (let o = 0; o < m.pos.length; o += 9) (m.fb[(o / 3) * 4] === FacadeStyle.Glass ? panes : rest).push({ p: m.pos, o });
    return [panes, rest];
}

it('finds a window behind its wall, and a gable drawn by the wall leaves it open', () => {
    const house = (gable: (m: MeshBuilder, w: Wall) => void) => {
        const m = new MeshBuilder(), w = Wall.between(m, new LocalFrame(0, 0, 0, 0), 0, 0, 8, 0, 0, 1), white = new Color('#ffffff');
        w.plain(0, 8, 0, 3, white);
        w.window(4, 3.8, 1, 1.2, { casing: white, sash: white });
        w.window(2, 1, 1, 1.2, { casing: white, sash: white });
        gable(m, w);
        w.done();
        return hiddenGlass(...sorted(m)).m2;
    };
    const red = new Color('#8a2020');
    expect(house((m, w) => m.tri(w.at(0, 3), w.at(8, 3), w.at(4, 7), red, w.n))).toBeGreaterThan(0.7);
    expect(house((_m, w) => w.plainGable(3, [[0, 3], [4, 7], [8, 3]], red))).toBe(0);
    expect(house((_m, w) => w.plainGable(3, [[0, 3], [1, 5.5], [4, 6.5], [7, 5.5], [8, 3]], red))).toBe(0);
    expect(house((_m, w) => w.gable(0, 8, 3, 4, 7, red))).toBe(0);
});

it('no hand-made building has either', async () => {
    // drawn text needs no picture here
    const any: object = new Proxy(function () { /* a canvas */ }, { get: (_t, k) => (k === 'width' ? 50 : k === Symbol.toPrimitive ? () => 0 : k === 'data' ? new Uint8ClampedArray(4 * 512 * 512) : any), set: () => true, apply: () => any });
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation((() => any) as never);
    const faces: Face[] = [], panes: Tri[] = [], walls: Tri[] = [], parts = MeshBuilder.prototype.geometryParts;
    vi.spyOn(MeshBuilder.prototype, 'geometryParts').mockImplementation(function* (this: MeshBuilder) { for (const f of facesOf(this.pos, this.col)) faces.push(f); const [p, w] = sorted(this); panes.push(...p); walls.push(...w); return yield* parts.call(this); });
    const wrong: string[] = [], blind: string[] = [];
    let looked = 0, tile = '', gen: GenBuilding[] = [];
    for (const [path, load] of Object.entries(import.meta.glob<{ default: unknown }>('../../../../town/tiles/*/buildings/*/building.tsx'))) {
        const [, t, id] = path.match(/tiles\/([^/]+)\/buildings\/([^/]+)\//)!;
        if (NOT_ALONE.has(id!)) continue;
        if (t !== tile) { tile = t!; gen = JSON.parse(readFileSync(`../../town/tiles/${t}/tile.gen.json`, 'utf8')).buildings; }
        const b = gen.find((g) => g.id === id);
        if (!b) continue;
        const C = (await load()).default as (p: BuildingDetailProps) => never, ground = () => b.ground ?? b.base, root = document.createElement('div');
        faces.length = panes.length = walls.length = 0;
        render(<C gen={b} heightAt={ground} />, root);
        for (let i = 0; i < 5; i++) { runSlots(1e6); await Promise.resolve(); } // those built in parts
        if (faces.length) looked++;
        const hid = BLIND.has(id!) ? null : hiddenGlass(panes, walls);
        if (hid && hid.m2 > LEAST) blind.push(`${t} ${id}: ${hid.m2.toFixed(2)} m2 of glass behind its wall, such as at ${hid.at!.map((v) => v.toFixed(1))}`);
        const found = STILL.has(id!) ? [] : clashes(faces), m2 = found.reduce((s, c) => s + c.area, 0), worst = found.sort((p, q) => q.area - p.area)[0];
        if (m2 > LEAST) wrong.push(`${t} ${id}: ${m2.toFixed(2)} m2, such as at ${worst!.at.map((v) => v.toFixed(2))} facing ${worst!.a.n.map((v) => v.toFixed(1))}`);
        render(null as never, root);
    }
    vi.restoreAllMocks();
    expect(looked).toBeGreaterThan(200);
    expect(wrong).toEqual([]);
    expect(blind).toEqual([]);
}, 240_000);

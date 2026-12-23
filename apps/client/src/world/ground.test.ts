// The picture painted on a tile's ground: beside a road the grass is worn, but not what is paved or gravelled.
import { describe, expect, it } from 'vitest';
import { GROUND, type GenTile, type XZ } from '@elmhood/town-kit';
import { inRing } from '../../../../packages/protocol/src/ring.ts';
import { segDist } from '../../../../packages/protocol/src/segment.ts';
import { GROUND_TEXTURE } from '../config.ts';
import { paintLand } from './ground.ts';

const square = (x0: number, z0: number, x1: number, z1: number): XZ[] => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];
const tile = (areas: [kind: string, ring: XZ[], hole?: XZ[]][], pts: XZ[]) => ({
    id: '+0_+0', bounds: { minX: 0, maxX: 250, minZ: 0, maxZ: 250 }, buildings: [], areas: areas.map(([kind, ring, hole], i) => ({ id: `a${i}`, kind, ring, ...(hole && { holes: [hole] }) })), rails: [],
    roads: [{ edge: 'r', kind: 'service', width: 4, pts, surface: 'asphalt' }],
}) as unknown as GenTile;

/** What colour each of `at` has in the end, by a canvas that keeps nothing but the order things are painted in. */
function painted(t: GenTile, at: readonly XZ[]): string[] {
    const k = GROUND_TEXTURE / 250, out = at.map(() => ''), stack: XZ[][][] = [];
    let rings: XZ[][] = [], clip: XZ[][] | null = null;
    const inside = (l: XZ[][], p: XZ) => l.filter((r) => inRing(r, ...p)).length % 2 === 1;
    // (a yard's lanes are a veil over its asphalt: what is under them is still that)
    const paint = (colour: unknown, where: (p: XZ) => boolean) => at.forEach((p, i) => { if (!String(colour).startsWith('rgba(') && (!clip || inside(clip, p)) && where(p)) out[i] = String(colour); });
    const g = {
        fillStyle: '', strokeStyle: '', lineWidth: 0, lineCap: '', lineJoin: '',
        fillRect(_x: number, _y: number, w: number) { if (w === GROUND_TEXTURE) paint(this.fillStyle, () => true); },
        beginPath() { rings = []; }, closePath() {}, moveTo(x: number, y: number) { rings.push([[x / k, y / k]]); }, lineTo(x: number, y: number) { rings.at(-1)!.push([x / k, y / k]); },
        fill() { paint(this.fillStyle, (p) => inside(rings, p)); },
        stroke() { paint(this.strokeStyle, (p) => rings.some((r) => r.slice(1).some((q, i) => segDist(...p, r[i]!, q) < this.lineWidth / k / 2))); },
        save() { stack.push(clip ?? []); }, clip() { clip = rings; }, restore() { const c = stack.pop()!; clip = c.length ? c : null; },
    };
    paintLand(g as unknown as CanvasRenderingContext2D, t);
    return out;
}

describe('the verge beside a road', () => {
    // a road from west to east through the middle; asked for half a metre beside its asphalt, and far from it
    const road: XZ[] = [[10, 125], [240, 125]], WORN = '#7d7a62', beside = (x: number): XZ => [x, 127.4];
    it('is worn in grass, and not in a yard', () => {
        const t = tile([['residential', square(0, 0, 100, 250)], ['industrial', square(100, 0, 200, 250)]], road);
        expect(painted(t, [beside(50), beside(150), beside(220), [50, 60], [150, 60]])).toEqual([WORN, GROUND.industrial, WORN, GROUND.residential, GROUND.industrial]);
    });
    it('is worn again in the grass that lies in a yard, whatever lies on what', () => {
        const t = tile([['grass', square(0, 100, 250, 150)], ['commercial', square(20, 0, 230, 250), square(180, 110, 200, 140)], ['grass', square(100, 110, 150, 140)], ['parking', square(120, 110, 130, 140)]], road);
        expect(painted(t, [beside(15), beside(50), beside(110), beside(125), beside(140), beside(190), [110, 115]])).toEqual([WORN, GROUND.commercial, WORN, GROUND.parking, WORN, WORN, GROUND.grass]);
    });
});

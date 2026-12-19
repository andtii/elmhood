import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { inRing } from '@elmhood/protocol';
import { FRONT, SELLER, STALL } from './stall.ts';
import { SPOT } from '../events/place.ts';

const root = `${process.cwd()}/../../town/tiles`;
type Tile = { buildings: { footprint: [number, number][] }[]; props: { kind: string; p: [number, number] }[]; trees: [number, number, number, string?][]; roads: { kind: string; width: number; pts: [number, number][] }[] };
const t = JSON.parse(readFileSync(`${root}/+0_+0/tile.gen.json`, 'utf8')) as Tile;
const segDist = (p: [number, number], a: [number, number], b: [number, number]) => {
    const dx = b[0] - a[0], dz = b[1] - a[1], l = dx * dx + dz * dz || 1;
    const u = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dz) / l));
    return Math.hypot(p[0] - a[0] - u * dx, p[1] - a[1] - u * dz);
};
// the stall's corners (with the price board) and the seller
const pts: [number, number][] = [[STALL.x - 1.9, STALL.z - 1.2], [STALL.x + 1.9, STALL.z - 1.2], [STALL.x - 1.9, STALL.z + 1.2], [STALL.x + 1.9, STALL.z + 1.2], [STALL.x, STALL.z], [SELLER.x, SELLER.z]];

describe('the mushroom stall on Stortorget', () => {
    it('stands clear of houses, lamps, trees and the roads', () => {
        for (const p of pts) {
            for (const b of t.buildings) {
                expect(inRing(b.footprint, p[0], p[1])).toBe(false);
                for (let i = 0; i < b.footprint.length; i++) expect(segDist(p, b.footprint[i]!, b.footprint[(i + 1) % b.footprint.length]!)).toBeGreaterThan(2);
            }
            for (const pr of t.props) expect(Math.hypot(pr.p[0] - p[0], pr.p[1] - p[1]), pr.kind).toBeGreaterThan(1.2);
            for (const tr of t.trees) expect(Math.hypot(tr[0] - p[0], tr[1] - p[1])).toBeGreaterThan(1.5);
            for (const r of t.roads) for (let i = 1; i < r.pts.length; i++) expect(segDist(p, r.pts[i - 1]!, r.pts[i]!), r.kind).toBeGreaterThan(r.width / 2 + 0.3);
        }
    });
    it('keeps away from the event stage and the benches, with the front open to the path', () => {
        expect(Math.hypot(SPOT.x - STALL.x, SPOT.z - STALL.z)).toBeGreaterThan(10);
        for (const b of [[126.7, -31.8], [130.1, -31.5], [132.1, -70], [134.3, -68.6]]) expect(Math.hypot(b[0]! - STALL.x, b[1]! - STALL.z)).toBeGreaterThan(5);
        expect(FRONT.z).toBeGreaterThan(STALL.z);
        expect(SELLER.z).toBeLessThan(STALL.z);
    });
});

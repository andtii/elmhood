// Where a street goes over the railway its pavements lie level with it over the slabs: on the real crossings in the towns.
import { resolve } from 'node:path';
import { expect, it } from 'vitest';
import { lineDist, tileId, tileOfWorld } from '@elmhood/protocol';
import { sampleGrid } from '../terrain.ts';
import { loadedTile } from '../../../../../tools/scripts/loadedTiles.ts';
import file from '../../../../../town/crossings.json';
import { PANEL_HALF } from '../light/crossings.ts';
import { buildRailTile } from '../rail/trackMesh.ts';
import type { Mesh } from 'three';
import { streetsOver, trackAt, tracksOver } from './atTracks.ts';
import { SurfaceBuilder } from './builder.ts';
import { KERB_H, ROAD_LIFT, buildRoads } from './roads.ts';

it('no kerb stands in a level crossing and no line is painted on its slabs, and beside it the pavements are as high as ever', () => {
    let kerbed = 0;
    for (const c of file.crossings) {
        const { tx, ty } = tileOfWorld(c.x, c.z), l = loadedTile(resolve(process.cwd(), '../..'), tileId(tx, ty));
        if (!l) { expect(c.area).toBe('country'); continue; }
        const s = new SurfaceBuilder(), marks = new SurfaceBuilder(), g = l.t.terrain[0]!, tracks = tracksOver(l.t.rails);
        expect(tracks.length, c.id).toBeGreaterThan(0);
        buildRoads(l.t, s, marks, l.streets);
        let over = 0, beside = 0;
        for (let i = 0; i < s.pos.length; i += 3) {
            const x = s.pos[i]!, z = s.pos[i + 2]!, d = Math.min(...tracks.map((t) => lineDist(t.pts, x, z))), up = s.pos[i + 1]! - sampleGrid(g, x, z) - ROAD_LIFT;
            if (Math.hypot(x - c.x, z - c.z) > 14) continue;
            if (d < PANEL_HALF) over = Math.max(over, up);
            else if (d > PANEL_HALF + 2) beside = Math.max(beside, up);
        }
        expect(over, c.id).toBeLessThan(0.015);   // (the ground itself falls a centimetre over a kerb's width)
        const painted = marks.pos.filter((_, i) => i % 3 === 0 && Math.hypot(marks.pos[i]! - c.x, marks.pos[i + 2]! - c.z) < 14 && tracks.some((t) => lineDist(t.pts, marks.pos[i]!, marks.pos[i + 2]!) < PANEL_HALF));
        expect(painted, c.id).toEqual([]);
        if (beside > KERB_H * 0.95) kerbed++;
    }
    expect(kerbed).toBeGreaterThan(2);
});
it('is only at a crossing: a street beside the railway keeps its kerb', () => {
    const rails = [{ pts: [[0, 0], [100, 0]] as [number, number][] }], t = tracksOver(rails, [{ x: 50, z: 1, reach: 8 }]);
    expect(trackAt(t, 50, 1)).toBe(1); expect(trackAt(t, 52, 2.4)).toBeGreaterThan(0); expect(trackAt(t, 50, 4)).toBe(0);
    expect(trackAt(t, 80, 1)).toBe(0);
    expect(tracksOver(rails, [{ x: 50, z: 20, reach: 8 }])).toEqual([]);
});
it('the bed of the track lies under the street, and is there again beside it', () => {
    for (const [x, z] of [[33, 786], [509.5, 1741.5]] as const) {
        const { tx, ty } = tileOfWorld(x, z), l = loadedTile(resolve(process.cwd(), '../..'), tileId(tx, ty))!, street = streetsOver(l.t), made = buildRailTile(l.t)!;
        const p = (made.object.getObjectByName('ballast') as Mesh).geometry.getAttribute('position');
        let under = 0, high = 0;
        for (let i = 0; i < p.count; i++) if (street(p.getX(i), p.getZ(i))) { under++; high = Math.max(high, p.getY(i) - sampleGrid(l.t.terrain[0]!, p.getX(i), p.getZ(i))); }
        expect(under).toBeGreaterThan(10); expect(high).toBeLessThan(ROAD_LIFT);
        expect(street(x + 40, z)).toBe(false);
        made.dispose();
    }
});

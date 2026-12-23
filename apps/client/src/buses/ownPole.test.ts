// The poles the map has no sign for, and the strips by those without a pavement, on the committed timetables and tiles.
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { lineDist, tileId, tileOfWorld, type BusTimetable } from '@elmhood/protocol';
import { prepare } from '@elmhood/buses';
import type { GenTile } from '@elmhood/town-kit';
import { DRIVE } from '../world/ground/carriageway.ts';
import { ownPole } from './ownPole.ts';
import { placeTop, room, stopPlace, stopsIn } from './stopPlace.ts';

const root = join(import.meta.dirname, '../../../../town'), read = (f: string) => JSON.parse(readFileSync(join(root, f), 'utf8'));
const towns = ['', ...readdirSync(join(root, 'areas'))].map((a) => ({ a, f: a ? `areas/${a}/buses.json` : 'buses.json' })).filter(({ f }) => existsSync(join(root, f)));
const tileAt = (x: number, z: number): GenTile | null => { const c = tileOfWorld(x, z), f = `tiles/${tileId(c.tx, c.ty)}/tile.gen.json`; return existsSync(join(root, f)) ? read(f) : null; };

describe('the stops the map has no sign for', () => {
    it.each(towns)('have their pole beside the road, by where the bus stops: $f', ({ f }) => {
        const p = prepare(read(f) as BusTimetable), wrong: string[] = [];
        p.tt.stops.forEach((s, i) => {
            const at = s.pole.length === 3 ? null : ownPole(p, i), t = at && tileAt(at.x, at.z);
            if (!at || !t) return;
            const past = Math.min(...t.roads.filter((r) => DRIVE.has(r.kind) && r.pts.length > 1).map((r) => lineDist(r.pts, at.x, at.z) - r.width / 2));
            // (the school's stands by its car park, where the bus turns)
            if (past < 0.25 || (past > 1 && s.name !== 'Gemöskolan')) wrong.push(`${s.name}: ${past.toFixed(2)} m from the road's edge`);
            // it looks at whoever comes
            const o = Math.sin(at.a), n = Math.cos(at.a), l = p.lines[at.line]!, k = Math.max(1, l.s.findIndex((q) => q >= at.s));
            if ((l.xs[k]! - l.xs[k - 1]!) * o + (l.zs[k]! - l.zs[k - 1]!) * n > 0) wrong.push(`${s.name}: turned away`);
        });
        expect(wrong).toEqual([]);
    });
    it('have a strip to stand on where the road has no pavement and there is room', () => {
        const got: string[] = [];
        for (const { a, f } of towns) if (a) for (const s of stopsIn(prepare(read(f) as BusTimetable))) {
            const t = tileAt(s.x, s.z), place = stopPlace(s, () => 100)!;
            if (!t || !room(s, place, t)) continue;
            got.push(`${a} ${s.x.toFixed(0)},${s.z.toFixed(0)}`);
            expect(placeTop(place, s.x, s.z), got.at(-1)).not.toBeNull();           // the pole stands on it
        }
        expect(got.length).toBeGreaterThan(5);
        // Göteryd, both ways; in Diö only at the station's bus road: its streets have pavements
        expect(got.filter((s) => s.startsWith('goteryd'))).toHaveLength(2);
        expect(got.filter((s) => s.startsWith('dio'))).toEqual(['dio 4875,-9130']);
    });
});

// A plain block with a flat roof (a school, a preschool, flats), drawn from the data until there are
// references: walls over a plinth, a row of windows a storey, doors where they are, and a roof with a fascia.
import type { Color } from 'three';
import { flatRoof } from './flat-roof.ts';
import type { Site } from './site.ts';
import { stoop } from './stoop.ts';
import { plainWindow } from './window-row.ts';

export type FlatBlock = {
    /** the walls' height over the base, and a storey's */
    top: number; storey: number;
    walls: 'boards' | 'brick' | 'plain';
    wall: Color; plinth: Color; frame: Color; door: Color; roof: Color; fascia: Color;
    /** doors: world x, z and width (over 1.4 m: two leaves) */
    doors: readonly (readonly [number, number, number])[];
    /** a window's width and height, and the space it takes along the wall */
    win: readonly [number, number, number];
};

const PLINTH = 0.3;

/** Draws it whole, round the building's footprint. */
export function drawBlock(s: Site, o: FlatBlock) {
    const doors = o.doors.map(([x, z, wd]) => {
        const { w, a } = s.near(x, z);
        return { w, wd, a: Math.min(w.len - wd / 2 - 0.4, Math.max(wd / 2 + 0.4, a)) };
    });
    for (const w of s.walls) {
        const mine = doors.filter((d) => d.w === w);
        for (const d of mine) {
            w.door(d.a, PLINTH, d.wd, 2.1, { colour: o.door, casing: o.frame, glazed: 0.6, double: d.wd > 1.4, crown: false });
            stoop(s, w, d.a, PLINTH, d.wd + 0.8);
        }
        const n = Math.floor((w.len - 0.6) / o.win[2]);
        for (let k = 0; k * o.storey + PLINTH + 0.9 + o.win[1] < o.top - 0.3; k++) {
            const sill = PLINTH + k * o.storey + 0.9;
            for (let i = 0; i < n; i++) {
                const a = (w.len * (i + 0.5)) / n;
                if (k === 0 && mine.some((d) => Math.abs(d.a - a) < (d.wd + o.win[0]) / 2 + 0.4)) continue;
                w.window(a, sill, o.win[0], o.win[1], { ...plainWindow(o.frame), seed: ((a * 7.31 + sill * 3.7) % 1 + 1) % 1 });
            }
        }
        w.plain(0, w.len, s.low, PLINTH, o.plinth);
        if (o.walls === 'boards') w.boards(0, w.len, PLINTH, o.top, o.wall);
        else if (o.walls === 'brick') w.brick(0, w.len, PLINTH, o.top, o.wall);
        else w.plain(0, w.len, PLINTH, o.top, o.wall);
        w.done();
    }
    flatRoof(s.m, s.f, s.ring, o.top, 0.35, 0.3, o.roof, o.fascia, o.fascia);
}

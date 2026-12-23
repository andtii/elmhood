import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Color } from 'three';
import { FacadeStyle } from '../facade.ts';
import { LocalFrame, dormer, gableRoof, type GableRoofOptions } from '../hand.ts';
import { MeshBuilder } from '../mesh-builder.ts';
import { roofCover } from './roof-cover.ts';

const { Tiles, Sheet, None } = FacadeStyle;

test('a roof nobody has said anything of lies in tiles or sheet metal by its colour and slope', () => {
    for (const [colour, slope, cover] of [
        ['#8f4a3a', 0.6, Tiles], ['#5a4139', 0.5, Tiles], ['#a04c34', 0.1, Sheet],        // red, brown, too flat
        ['#2f3236', 0.8, Tiles], ['#3d4043', 0.2, Sheet], ['#6c7176', 0.6, Sheet],        // black, too flat, pale grey
        ['#5d7d63', 0.6, Sheet], ['#cda968', 0.3, Sheet], ['#e8e6dc', 0.4, None],         // green, sand, a white canopy
    ] as const) assert.equal(roofCover(new Color(colour), slope), cover, `${colour} at ${slope}`);
});

const roof: GableRoofOptions = { u0: -5, u1: 5, W: 4, eave: 3, ridge: 6, colour: new Color('#2f3236'), under: new Color('#ffffff') };
/** What each corner in the roof's colour is covered with, and how far up the slope it says it is, with its height. */
function corners(o: GableRoofOptions, more?: (m: MeshBuilder, f: LocalFrame) => void) {
    const m = new MeshBuilder(), f = new LocalFrame(0, 0, 0, 0), out: { cover: number; up: number; run: number; y: number }[] = [];
    if (more) more(m, f); else gableRoof(m, f, o);
    for (let v = 0; v < m.pos.length / 3; v++) if (m.fb[v * 4] === Tiles || m.fb[v * 4] === Sheet) out.push({ cover: m.fb[v * 4]!, up: m.fa[v * 4 + 1]!, run: m.fa[v * 4 + 2]!, y: m.pos[v * 3 + 1]! });
    return out;
}

test('the courses go up each slope from its eave, on the roof and on its dormers', () => {
    const top = corners(roof), low = Math.min(...top.map((c) => c.y));
    assert.equal(top.length, 12); // two slopes, two triangles each
    for (const c of top) { assert.equal(c.cover, Tiles); assert.equal(c.up, c.y > low + 0.01 ? c.run : 0); }
    const d = corners(roof, (m, f) => dormer(m, f, roof, { u: 0, side: 1, halfWidth: 1, eave: 4.2, ridge: 5.2, colour: roof.colour, under: roof.under, wall: roof.under }).done());
    assert.equal(d.length, 12);
    for (const c of d) assert.equal(c.up, c.y > 5.1 ? c.run : 0);
});

test('what was seen goes before the guess', () => {
    assert.ok(corners({ ...roof, cover: Sheet }).every((c) => c.cover === Sheet));
    assert.equal(corners({ ...roof, cover: 0 }).length, 0);
    assert.ok(corners({ ...roof, colour: new Color('#6c7176'), steps: 0.4 }).every((c) => c.cover === Tiles));
});

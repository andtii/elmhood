import { describe, expect, it } from 'vitest';
import { Group, Mesh, MeshBasicMaterial, Sprite } from 'three';
import type { Hall } from '../hall/types.ts';
import { toWorld } from '../pool/frame.ts';
import { bedPoints, inTheWay, sameRoom, throughCylinder, type Sight } from './sight.ts';
import { veil } from './veil.ts';

// a pool table turned some way: its frame's y runs from the head (-) to the foot (+)
const t = { x: 100, y: 40, z: -50, yaw: 0.7, length: 2.2, width: 1.25 };
const HW = 0.5, HL = 1, BED = 0.79;
const sight = (x: number, y: number, h: number): Sight => { const [ex, ez] = toWorld(t, x, y); return { eye: [ex, t.y + h, ez], bed: bedPoints(t, 2 * HW, 2 * HL, BED) }; };
const who = (s: Sight, x: number, y: number, was?: '' | 'tag' | 'all') => { const [px, pz] = toWorld(t, x, y); return inTheWay(s, px, t.y, pz, was); };

describe("somebody in the way of a table's camera", () => {
    const aim = sight(0, -1.7, 1.21);           // low behind the head, looking down the table
    it('between the camera and the table, or right by the camera: left out', () => {
        expect(who(aim, 0, -1.35)).toBe('all');
        expect(who(aim, 0.3, -1.4)).toBe('all');
        expect(who(aim, -0.5, -1.8)).toBe('all');
    });
    it('beside the table, behind the camera and at the far end: drawn', () => {
        expect(who(aim, 1.1, 0)).toBe('');
        expect(who(aim, -1, 0.8)).toBe('');
        expect(who(aim, 0, 1.6)).toBe('');
        expect(who(aim, 0, -2.6)).toBe('');
    });
    it('from over the middle only the name tag of one who leans over the rail goes', () => {
        const top = sight(0, 0, 2.19);
        expect(who(top, 0.85, 0)).toBe('tag');
        expect(who(top, 1.1, 0)).toBe('');
        expect(who(top, 0, 1.45)).toBe('');
    });
    it('is not somebody on the floor above, or far off', () => {
        const [x, z] = toWorld(t, 0, -1.35);
        expect(inTheWay(aim, x, t.y + 3, z)).toBe('');
        expect(who(aim, 0, -20)).toBe('');
    });
    it('comes back only when clear of the line by a margin', () => {
        let x = 0;
        while (who(aim, x, -1.2) === 'all') x += 0.01;
        expect(who(aim, x, -1.2, '')).not.toBe('all');
        expect(who(aim, x, -1.2, 'all')).toBe('all');
        expect(who(aim, x + 0.2, -1.2, 'all')).not.toBe('all');
    });
});

describe('a line through a cylinder', () => {
    it('through it, over it, short of it, straight down into it', () => {
        expect(throughCylinder([0, 1, 0], [4, 1, 0], 2, 0.2, 0.3, 0, 2)).toBe(true);
        expect(throughCylinder([0, 3, 0], [4, 3, 0], 2, 0, 0.3, 0, 2)).toBe(false);
        expect(throughCylinder([0, 1, 0], [1.5, 1, 0], 2, 0, 0.3, 0, 2)).toBe(false);
        expect(throughCylinder([2, 5, 0], [2, 1, 0], 2, 0.1, 0.3, 0, 2)).toBe(true);
    });
});

describe('a figure left out', () => {
    it('loses its tags and is drawn with nothing, and gets its own material back', () => {
        const mat = new MeshBasicMaterial(), g = new Group(), m = new Mesh(undefined, mat), tag = new Sprite();
        m.castShadow = true;
        g.add(m, tag);
        veil(g, 'all', '');
        expect(m.material).not.toBe(mat);
        // still in the scene with a visible material: that is what three.js draws shadows of
        expect(m.visible && m.castShadow && (m.material as MeshBasicMaterial).visible).toBe(true);
        expect((m.material as MeshBasicMaterial).colorWrite).toBe(false);
        expect(tag.visible).toBe(false);
        veil(g, 'all', 'all');
        veil(g, 'tag', 'all');
        expect(m.material).toBe(mat);
        veil(g, '', 'tag');
        expect(m.material).toBe(mat);
    });
});

describe('who sees the score of a table they only stand near', () => {
    const square = (x: number) => [[x, 0], [x + 10, 0], [x + 10, 10], [x, 10]] as [number, number][];
    const hall = (name: string, x: number, y: number) => ({ name, floor: square(x), floorY: y, ceilingY: y + 2.6, boards: [], doors: [] }) as unknown as Hall;
    const halls = [hall('pub', 0, 100), hall('cellar', 0, 96.5)], table = { x: 5, y: 96.5, z: 5 };
    it('those in the same room, not those above or outside', () => {
        expect(sameRoom(halls, table, { x: 2, y: 96.5, z: 2 })).toBe(true);
        expect(sameRoom(halls, table, { x: 2, y: 100, z: 2 })).toBe(false);
        expect(sameRoom(halls, table, { x: -3, y: 99.9, z: 5 })).toBe(false);
    });
    it('a table out of doors: everybody near', () => {
        expect(sameRoom(halls, { x: 30, y: 100, z: 5 }, { x: 28, y: 100, z: 5 })).toBe(true);
    });
});

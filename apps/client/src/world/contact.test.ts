import { describe, expect, it } from 'vitest';
import { Group, Matrix4 } from 'three';
import { contactAt, Contacts, FADE } from './contact.ts';

describe('the patches where things meet the ground', () => {
    it('fade out with the distance, over the last third of it', () => {
        expect(contactAt(0, 30)).toBe(1);
        expect(contactAt(20, 30)).toBeCloseTo(1);
        expect(contactAt(25, 30)).toBeCloseTo(0.5);
        expect(contactAt(31, 30)).toBe(0);
    });
    it('are one draw call, of those pushed since the last picture', () => {
        const c = new Contacts(), m = new Matrix4().makeRotationY(1).setPosition(3, 100, -4);
        for (let i = 0; i < 5; i++) c.push(m, 0.8, 2.1, 0.4);
        c.push(m, 0.8, 2.1, 0);   // too far off to be seen
        c.flush();
        expect(c.mesh.count).toBe(5);
        expect(c.mesh.visible).toBe(true);
        const half = c.mesh.geometry.getAttribute('iHalf');
        expect([half.getX(4), half.getY(4)]).toEqual([Math.fround(0.8 + FADE), Math.fround(2.1 + FADE)]);
        const at = new Matrix4();
        c.mesh.getMatrixAt(4, at);
        expect(at.elements[12]).toBeCloseTo(3);
        expect(at.elements[13]).toBeGreaterThan(100);
        expect(at.elements[13]).toBeLessThan(100.05);
        c.flush();
        expect(c.mesh.visible).toBe(false);
    });
    it('are gone with a figure that is hidden after it was pushed, or stands in a scene of its own', () => {
        const c = new Contacts(), town = new Group(), who = [new Group(), new Group(), new Group(), new Group()], at = new Matrix4();
        who.forEach((g, i) => c.push(new Matrix4().setPosition(i, 0, 0), 1, 1, 1, g));
        town.add(c.mesh, ...who.slice(0, 3));
        who[0]!.visible = false;
        c.flush();
        expect(c.mesh.count).toBe(2);
        const xs = [0, 1].map((i) => { c.mesh.getMatrixAt(i, at); return at.elements[12]; }).sort();
        expect(xs).toEqual([1, 2]);
    });
    it('are not written over by whoever pushes after the flush: those are the next picture\'s', () => {
        const c = new Contacts(), hidden = new Group(), at = new Matrix4(), x = (i: number) => { c.mesh.getMatrixAt(i, at); return at.elements[12]; };
        new Group().add(c.mesh, hidden);
        hidden.visible = false;
        const put = (n: number, who: Group | null = null) => c.push(new Matrix4().setPosition(n, 0, 0), 1, 1, 1, who);
        put(1, hidden); put(2); put(3);
        c.flush();
        put(1, hidden); put(2);
        expect([x(0), x(1)].sort()).toEqual([2, 3]);
        put(4);
        c.flush();
        expect([x(0), x(1)].sort()).toEqual([2, 4]);
    });
    it('never overflow', () => {
        const c = new Contacts(), m = new Matrix4();
        for (let i = 0; i < 1000; i++) c.push(m, 1, 1, 1);
        c.flush();
        expect(c.mesh.count).toBeLessThan(300);
    });
});

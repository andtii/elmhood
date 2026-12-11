import { describe, expect, it } from 'vitest';
import { MeshBuilder } from '@elmhood/town-kit';
import { TOWER as LANDMARK, towerSolid } from '../../../../town/tiles/+2_-1/landmark.ts';
import { ARRIVE, CABIN, CABIN_DOOR, DOOR, RACK, REACH, ROOF, ROOF_R, ROOF_Y, TOWER, onRoof, placeAt } from './site.ts';

describe('the site', () => {
    it('is the landmark’s tower, with the roof where its collider has it', () => {
        expect(TOWER).toEqual(LANDMARK);
        const m = new MeshBuilder();
        towerSolid(m);
        const { vertices } = m.trimesh();
        let top = -Infinity, rim = 0;
        for (let i = 0; i < vertices.length; i += 3) {
            if (vertices[i + 1] > top + 1e-6) { top = vertices[i + 1]; rim = 0; }
            if (Math.abs(vertices[i + 1] - top) < 1e-6) rim = Math.max(rim, Math.hypot(vertices[i] - TOWER.x, vertices[i + 2] - TOWER.z));
        }
        expect(top).toBeCloseTo(TOWER.y + ROOF, 4);
        expect(ROOF_R).toBeLessThanOrEqual(rim + 1e-6);
    });

    it('has the door outside the shaft and everything on the roof inside its rim', () => {
        expect(Math.hypot(DOOR.x - TOWER.x, DOOR.z - TOWER.z)).toBeGreaterThan(8);
        for (const s of [ARRIVE, CABIN_DOOR]) expect(onRoof(s.x, s.y, s.z)).toBe(true);
        expect(CABIN.r + Math.hypot(CABIN.d, CABIN.w) / 2).toBeLessThan(ROOF_R);
        expect(RACK.r + 0.3).toBeLessThan(ROOF_R);
    });

    it('faces the door at the foot, and the rack where the lift lets you out', () => {
        const fwd = (yaw: number) => [-Math.sin(yaw), -Math.cos(yaw)];
        const [dx, dz] = fwd(DOOR.yaw);
        expect(dx * (TOWER.x - DOOR.x) + dz * (TOWER.z - DOOR.z)).toBeGreaterThan(0);
        const [ax, az] = fwd(ARRIVE.yaw);
        expect(ax * (ARRIVE.x - TOWER.x) + az * (ARRIVE.z - TOWER.z)).toBeLessThan(0);
    });

    it('offers each thing only where it is', () => {
        expect(placeAt(DOOR.x, DOOR.y, DOOR.z)).toBe('door');
        expect(placeAt(DOOR.x, DOOR.y - 1.5, DOOR.z)).toBe('door');       // the drive is lower
        expect(placeAt(DOOR.x + 5, DOOR.y, DOOR.z)).toBe('');
        expect(placeAt(ARRIVE.x, ROOF_Y, ARRIVE.z)).toBe('rack');
        expect(placeAt(CABIN_DOOR.x, ROOF_Y, CABIN_DOOR.z)).toBe('cabin');
        expect(placeAt(TOWER.x, ROOF_Y, TOWER.z)).toBe('');
        // the same place 50 m lower (at the foot, inside the shaft) is nothing
        expect(placeAt(ARRIVE.x, TOWER.y, ARRIVE.z)).toBe('');
        // where you arrive isn't where the lift goes down again
        expect(Math.hypot(ARRIVE.x - CABIN_DOOR.x, ARRIVE.z - CABIN_DOOR.z)).toBeGreaterThan(REACH.cabin);
    });
});

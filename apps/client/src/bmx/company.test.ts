import { expect, it } from 'vitest';
import { newRider } from './sim.ts';
import type { Mate } from './live.ts';
import { nearest } from './view/company.ts';

const mate = (id: number, x: number, y: number, z: number) => ({ id, pid: `${id}`, name: '', r: newRider({ x, y, z, yaw: 0 }), list: [{}] }) as unknown as Mate;
it('lets everybody in, and draws the nearest as many as the machine is good for', () => { const all = Array.from({ length: 40 }, (_, i) => mate(i, 40 - i, 22.5, 0)); expect(nearest(all, { x: 0, y: 22.5, z: 0 }, 12).map((m) => m.r.x).every((x) => x <= 12)).toBe(true); expect(nearest(all, { x: 0, y: 22.5, z: 0 }, 12).length).toBe(12); });
it('draws those on the next floor only near by', () => { expect(nearest([mate(1, 0, 15, 5), mate(2, 50, 15, 5)], { x: 0, y: 22.5, z: 0 }, 12).map((m) => m.id)).toEqual([1]); });

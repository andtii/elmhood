// What a player's page says of itself 15 times a second, to the centimetre. Shared by the client
// (net/net.ts) and a load test's players (packages/load), so a test sends what a page sends.
import type { EntityState } from './messages.ts';

const r2 = (v: number) => Math.round(v * 100) / 100;

export const playerAt = (x: number, y: number, z: number, yaw: number, vx: number, vy: number, vz: number, anim: string): EntityState => ({
    kind: 'player', x: r2(x), y: r2(y), z: r2(z), yaw: r2(yaw), vx: r2(vx), vy: r2(vy), vz: r2(vz), anim,
});

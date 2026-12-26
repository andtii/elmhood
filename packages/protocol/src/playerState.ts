// What a player's page says of itself (stateSend.ts: when), to the centimetre. Shared by the client
// (net/net.ts) and a load test's players (packages/load), so a test sends what a page sends.
import { r2 } from './num.ts';
import type { EntityState } from './messages.ts';

export const playerAt = (x: number, y: number, z: number, yaw: number, vx: number, vy: number, vz: number, anim: string): EntityState => ({
    kind: 'player', x: r2(x), y: r2(y), z: r2(z), yaw: r2(yaw), vx: r2(vx), vy: r2(vy), vz: r2(vz), anim,
});

/** Whether two states say the same (a place in a train apart: sameAboard). The server goes by it too. */
export function sameState(a: EntityState, b: EntityState): boolean {
    return a.x == b.x && a.y == b.y && a.z == b.z && a.yaw == b.yaw && a.vx == b.vx && a.vy == b.vy && a.vz == b.vz
        && a.kind == b.kind && a.anim == b.anim && (a.talk ?? false) == (b.talk ?? false) && (a.seat ?? '') == (b.seat ?? '')
        && (a.costume ?? '') == (b.costume ?? '') && (a.adv ?? 0) == (b.adv ?? 0) && (a.torch ?? false) == (b.torch ?? false)
        && (a.ride ?? '') == (b.ride ?? '');
}

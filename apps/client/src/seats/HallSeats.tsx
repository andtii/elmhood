// A hall's seats (its `seats`: the chairs, stools and benches its furniture lays out, town-kit's
// pub-furniture.ts) on offer while the player is near it: twice a second, the halls of the loaded
// tiles within 60 m. Each seat's key is 'room/<hall>/<n>'. And the street's benches within 40 m
// (benches.ts).
import { component } from 'sigx';
import { useTimedFrame } from '../meter/timing.ts';
import { me } from '../state.ts';
import { loadedHalls } from '../hall/found.ts';
import type { Hall } from '../hall/types.ts';
import { offerSeats, withdrawSeats } from './state.ts';
import { benchSeats } from './benches.ts';
import { tileData } from '../world/tileIndex.ts';
import { heightAt } from '../world/terrain.ts';
import { tileId, tileOfWorld } from '@elmhood/protocol';
import type { NamedSeat } from './types.ts';

const NEAR = 60;

/** The seats of halls near (x, z), named. */
export function hallSeats(halls: readonly Hall[], x: number, z: number): Map<string, NamedSeat[]> {
    const out = new Map<string, NamedSeat[]>();
    for (const h of halls) {
        if (!h.seats?.length) continue;
        const [cx, cz] = h.floor.reduce((a, p) => [a[0] + p[0] / h.floor.length, a[1] + p[1] / h.floor.length], [0, 0]);
        if (Math.hypot(cx - x, cz - z) > NEAR) continue;
        out.set(h.id, h.seats.map((s, i) => ({ ...s, key: `room/${h.id}/${i}` })));
    }
    return out;
}

export const HallSeats = component((ctx) => {
    let lookIn = 0;
    const on = new Set<string>();
    useTimedFrame('seats', (_, dt) => {
        lookIn -= dt;
        if (lookIn > 0) return;
        lookIn = 0.5;
        const near = hallSeats(loadedHalls(), me.position.x, me.position.z);
        for (const id of on) if (!near.has(id)) { withdrawSeats(`hall-${id}`); on.delete(id); }
        for (const [id, seats] of near) if (!on.has(id)) { offerSeats(`hall-${id}`, seats); on.add(id); }
        // the benches of the tile underfoot and those round it
        const px = me.position.x, pz = me.position.z, c = tileOfWorld(px, pz), props = [];
        for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) props.push(...(tileData.get(tileId(c.tx + dx, c.ty + dz))?.props ?? []));
        offerSeats('benches', benchSeats(props, px, pz, 40, heightAt));
    });
    ctx.onUnmounted(() => { for (const id of on) withdrawSeats(`hall-${id}`); withdrawSeats('benches'); });
    return () => null;
});

// What the probe and the dev switches know of the animals that follow players.
import { DEFAULT_LOOK, encodeLook } from '@elmhood/protocol';
import { HOME } from '../state.ts';
import { heightAt } from '../world/terrain.ts';
import type { Follow, Owner } from './follow.ts';

const query = typeof location === 'undefined' ? null : new URLSearchParams(location.search).get('pets');

export const pets = {
    /** `?pets=off` leaves them out */
    on: query !== 'off',
    /** `?pets=25`: the animals of so many more players who go round on the station square (what they cost: pnpm perf) */
    pretend: Math.min(50, Math.max(0, Math.floor(Number(query) || 0))),
    codes: (['dog', 'cat', 'moose'] as const).map((pet) => encodeLook({ ...DEFAULT_LOOK, pet })),
    /** Where pretended player `i` is at `t` seconds. */
    walk(i: number, t: number, o: Owner) {
        const r = 4 + (i % 5) * 1.6, w = 1.5 / r, a = t * w + i * 2.4;
        o.x = HOME.x + Math.cos(a) * r; o.z = HOME.z + 1 + Math.sin(a) * r; o.y = heightAt(o.x, o.z) ?? 0;
        o.yaw = Math.PI - a; o.speed = 1.5; o.away = false; o.emote = '';
    },
    drawn: 0,
    mine: null as Follow | null,
    all: null as ReadonlyMap<number, { kind: string; f: Follow; d: number }> | null,
};

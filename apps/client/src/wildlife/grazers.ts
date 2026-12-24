// What grazes in the pastures between the towns (world/light/pastures.ts), the kinds as data: how many, when in the year they are out, their young and their coats.
// Each has a part of the pasture to itself, so none walks into another, and goes there from spot to spot by the shared clock as the deer do (herds.ts): the same for
// every client, nothing sent. Made up: no farm's own animals. Pure, tested.
import { hashString } from '@elmhood/protocol';
import type { Color } from 'three';
import type { Pasture } from '../world/light/pastures.ts';
import { rng } from '../world/nature/rand.ts';
import type { Herd, XZ } from './herds.ts';

export type Grazer = {
    name: string;
    /** how many in a pasture, at least and at most, and how many of them have a young one */
    many: [number, number]; young: number; youngScale: number;
    /** out from this day to that one (MM-DD), inside the rest of the year; none: out all year */
    out?: [string, string];
    /** metres to itself */
    room: number;
    /** laid over the model's own colours, one to an animal */
    coats: readonly Color[];
};

/** Metres an animal keeps from the fence. */
const OFF = 3;

export const isOut = (g: Pick<Grazer, 'out'>, date: string): boolean => !g.out || (date.slice(5) >= g.out[0] && date.slice(5) <= g.out[1]);

/** Those in a pasture on `date` (YYYY-MM-DD). */
export function grazersIn(p: Pasture, g: Grazer, date: string): Herd[] {
    if (!isOut(g, date)) return [];
    const r = rng(hashString(`${g.name}:${p.id}`)), L = p.len - OFF, W = p.wid - OFF;
    const nu = Math.max(1, Math.floor((2 * L) / g.room)), nv = Math.max(1, Math.floor((2 * W) / g.room)), parts: [number, number][] = [];
    for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) parts.push([i, j]);
    for (let i = parts.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [parts[i], parts[j]] = [parts[j]!, parts[i]!]; }
    const many = Math.min(parts.length, g.many[0] + Math.floor(r() * (g.many[1] - g.many[0] + 1)));
    return parts.slice(0, many).map(([i, j], k): Herd => {
        const spots = Array.from({ length: 5 }, (): XZ => {
            const u = -L + ((i + 0.22 + 0.56 * r()) * 2 * L) / nu, v = -W + ((j + 0.22 + 0.56 * r()) * 2 * W) / nv;
            return [p.x + p.ux * u - p.uz * v, p.z + p.uz * u + p.ux * v];
        });
        const coat = g.coats[Math.floor(r() * g.coats.length)], a = r() * Math.PI * 2, period = 70 + r() * 90;
        const members: Herd['members'] = [{ ox: 0, oz: 0, phase: r() * 100, coat }];
        if (r() < g.young) members.push({ ox: Math.cos(a) * g.room * 0.17, oz: Math.sin(a) * g.room * 0.17, phase: r() * 100, coat, young: true, scale: g.youngScale * (0.92 + 0.16 * r()) });
        return { id: `${g.name}:${p.id}:${k}`, spots, members, period, shift: r() * period, seed: Math.floor(r() * 2 ** 31) };
    });
}

// The moose park without a fence (docs/design/moose-park.md): a glade in the forest north-east of Älmhult where six
// moose are always at home and are used to people. Where it is, who lives there and where they go: deterministic, from the
// shared clock like every herd (herds.ts). Pure, tested in park.test.ts.
import { hashString } from '@elmhood/protocol';
import type { GenTile } from '@elmhood/town-kit';
import type { Clearing } from '../world/nature/clearings.ts';
import { rng } from '../world/nature/rand.ts';
import type { Herd, Member, XZ } from './herds.ts';
import { mooseGround } from './moose.ts';

/** The glade: its middle, how far it is open (m), how far the moose go (m), and the tile it lies in. */
export const PARK = { x: 874, z: -1112, open: 21, roam: 18, tile: '+3_+4' } as const;
/** The sign by the path, its face towards whoever comes along it; where one lands from the map. */
export const SIGN = { x: 853, z: -1115.8, yaw: Math.PI / 2 } as const;
export const LAND = { x: 848.5, z: -1114.5, yaw: -Math.PI / 2 } as const;
/** No filler trees in the glade nor between it and the sign. */
export const PARK_CLEARINGS: Clearing[] = [{ pts: [[PARK.x, PARK.z]], r: PARK.open }, { pts: [[LAND.x - 3, LAND.z], [PARK.x, PARK.z]], r: 5 }];

/** Who lives there: a cow with two calves, a cow with one, a bull. */
const FAMILIES = [{ young: 2, male: false }, { young: 1, male: false }, { young: 0, male: true }] as const;
const SPOTS = 14;

/** The park's families, if `t` is its tile. */
export function parkHerds(t: GenTile): Herd[] {
    if (t.id !== PARK.tile) return [];
    const ground = mooseGround(t);
    return FAMILIES.map((f, n) => {
        const r = rng(hashString(`moosepark:${n}`)), spots: XZ[] = [];
        for (let i = 0; i < 200 && spots.length < SPOTS; i++) {
            const a = r() * Math.PI * 2, d = Math.sqrt(r()) * PARK.roam, p: XZ = [PARK.x + Math.cos(a) * d, PARK.z + Math.sin(a) * d];
            // each family has a third of the glade for its own, so that they don't stand in each other
            const third = Math.abs(((a - (n * Math.PI * 2) / 3 + Math.PI * 3) % (Math.PI * 2)) - Math.PI) < Math.PI / 3 - 0.25;
            if (third && d > 7 && ground.spot(p) && spots.every((q) => ground.walk(p, q))) spots.push(p);
        }
        const members: Member[] = [{ ox: 0, oz: 0, phase: r() * 100, ...(f.male ? { male: true } : {}) }];
        for (let i = 0; i < f.young; i++) {
            const a = (i / 2) * Math.PI * 2 + r(), d = 2.6 + r();
            members.push({ ox: Math.cos(a) * d, oz: Math.sin(a) * d, phase: r() * 100, young: true, scale: 0.52 + r() * 0.08 });
        }
        return { id: `moosepark^${n}`, spots, members, period: 55 + r() * 30, shift: r() * 60, seed: Math.floor(r() * 2 ** 31), tame: true };
    });
}

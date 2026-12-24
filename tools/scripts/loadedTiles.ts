// The tiles as the game has them (apps/client/src/world/asLoaded.ts), read from town/ without a page: for the audit, the mid blocks
// and the ways over the tiles' edges.
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import type { GenTile, HouseLooks } from '../../packages/town-kit/src/index.ts';
import { tileId } from '../../packages/protocol/src/grid.ts';
import { postOf, type Past } from '../../packages/protocol/src/pastEdge.ts';
import { gapsInBays } from '../../apps/client/src/world/lotWays.ts';
import { withYardBays } from '../../apps/client/src/world/worksLand.ts';
import { withPlatform } from '../../apps/client/src/world/platformThings.ts';
import { asLoaded, housesOf, type Known, type Taken, type WholeStreets } from '../../apps/client/src/world/asLoaded.ts';
import type { StreetData } from '../../apps/client/src/world/ground/streetPaint.ts';
import { lookAgain } from './lookAgain.ts';
import { platformLands } from './platformLands.ts';
import { worksLands } from './worksLands.ts';
import { wholeStreets } from './wholeStreets.ts';
import { fromMiddle, townOfTile } from '../../apps/client/src/world/stream/towns.ts';

export const json = <T>(f: string): T | undefined => (existsSync(f) ? JSON.parse(readFileSync(f, 'utf8')) as T : undefined);

type Towns = Parameters<typeof fromMiddle>[0];
const regions = new Map<string, Towns>(), placeHouses = new Map<string, Taken>();
const townsOf = (root: string): Towns => regions.get(root) ?? regions.set(root, json<{ towns: Towns }>(join(root, 'town/region.json'))?.towns ?? []).get(root)!;

/** The buildings with a place in them (town/places.gen.json, a town's town/areas/<key>/): never cut into homes (town-kit's split-rows.ts), and what it is by them. */
function housesWithPlaces(root: string, key: string): Taken {
    const f = join(root, 'town', key ? `areas/${key}` : '', 'places.gen.json');
    return placeHouses.get(f) ?? placeHouses.set(f, housesOf(json<{ places: { b?: string; kind: string }[] }>(f)?.places ?? [])).get(f)!;
}

/** What is known of tile `t` beside its data. */
export const knownOf = (root: string, t: { id: string; tx: number; ty: number }): Known & { town: string } => ({ ...seenOf(root, t), again: lookAgain(root)[t.id], land: landOf(root, t.id) });
/** What we lay in a tile of what reaches over its edges: the works' yards, the platforms' things. */
export const landOf = (root: string, id: string) => withPlatform(worksLands(root)[id], platformLands(root)[id]);
/** The same, but for what the tiles round it have to do with it. */
export function seenOf(root: string, t: { id: string; tx: number; ty: number }): Known & { town: string } {
    const towns = townsOf(root), dir = join(root, 'town/tiles', t.id), looks = join(dir, 'looks.ts'), town = townOfTile(towns, t.tx, t.ty);
    // (its folder is read once: asking the disk about every house of the town is slow, on Windows most of all)
    const made = join(dir, 'buildings'), hand = new Set(existsSync(made) ? readdirSync(made).filter((id) => existsSync(join(made, id, 'building.tsx'))) : []);
    return {
        town, taken: housesWithPlaces(root, town), middle: fromMiddle(towns, t.tx, t.ty), village: !!town, hand: (id) => hand.has(id),
        looks: existsSync(looks) ? (createRequire(looks)(looks) as { looks: HouseLooks }).looks : undefined,
    };
}

type Terrain = GenTile['terrain'][0];
const grounds = new Map<string, Terrain | null>();
export const genOf = (root: string, id: string) => {
    const f = join(root, 'town/tiles', id, 'tile.gen.json'), gen = json<GenTile>(f);
    if (!grounds.has(f)) grounds.set(f, gen?.terrain[0] ?? null);
    return gen;
};

/** A tile with the ground past its edges, read from the next tiles' own: what the page has of it comes with the client (pastEdge.ts). Each sample asked for is written down in `posts`. */
export function withGround<T extends Pick<GenTile, 'terrain'>>(root: string, t: T, posts = new Map<number, number>()): T {
    const g = t.terrain[0]!, past: Past = {
        get(key) { const h = posts.get(key) ?? past.peek!(key); if (h !== undefined) posts.set(key, h); return h; },
        peek(key) {
            const [i, j] = postOf(key), x = g.origin[0] + i * g.step, z = g.origin[1] + j * g.step, id = tileId(Math.floor(x / 250), Math.floor(-z / 250)), f = join(root, 'town/tiles', id, 'tile.gen.json');
            if (!grounds.has(f)) genOf(root, id);
            const n = grounds.get(f);
            return n ? n.heights[Math.round((z - n.origin[1]) / n.step) * n.n + Math.round((x - n.origin[0]) / n.step)] : undefined;
        },
    };
    return { ...t, terrain: [{ ...g, past }, ...t.terrain.slice(1)] };
}

export type Loaded = { t: GenTile; streets?: StreetData; hand: Set<string>; whole: WholeStreets; taken: Taken; looks?: HouseLooks };
/** Tile `id` as the game has it, but for its lakes, clearings and benches; null where there is none. `fronts`: what the next one says of its strips (edgeWays.ts); `posts`: as withGround's. */
export function loadedTile(root: string, id: string, fronts?: Known['fronts'], posts?: Map<number, number>): Loaded | null {
    const dir = join(root, 'town/tiles', id), gen = genOf(root, id);
    if (!gen) return null;
    const known = knownOf(root, gen), hand = new Set(gen.buildings.filter((b) => known.hand(b.id)).map((b) => b.id));
    const streets = json<StreetData>(join(dir, 'streets.gen.json'));
    const whole = wholeStreets(root, gen, known.town), t = asLoaded(withGround(root, gen, posts), known.town, { ...known, fronts, streets, whole });
    return { t, streets: streets && withYardBays(gapsInBays(streets, t), t), hand, whole, taken: known.taken, looks: known.looks };
}

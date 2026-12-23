// The tiles as the game has them (apps/client/src/world/asLoaded.ts), read from town/ without a page: for the audit, the mid blocks
// and the ways over the tiles' edges.
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import type { GenTile, HouseLooks } from '../../packages/town-kit/src/index.ts';
import { gapsInBays } from '../../apps/client/src/world/lotWays.ts';
import { asLoaded, type Known } from '../../apps/client/src/world/asLoaded.ts';
import type { StreetData } from '../../apps/client/src/world/ground/streetPaint.ts';
import { fromMiddle, townOfTile } from '../../apps/client/src/world/stream/towns.ts';

export const json = <T>(f: string): T | undefined => (existsSync(f) ? JSON.parse(readFileSync(f, 'utf8')) as T : undefined);

type Towns = Parameters<typeof fromMiddle>[0];
const regions = new Map<string, Towns>(), placeHouses = new Map<string, Set<string>>();
const townsOf = (root: string): Towns => regions.get(root) ?? regions.set(root, json<{ towns: Towns }>(join(root, 'town/region.json'))?.towns ?? []).get(root)!;

/** The buildings with a place in them (town/places.gen.json, a town's town/areas/<key>/): never cut into homes (town-kit's split-rows.ts). */
function housesWithPlaces(root: string, key: string): Set<string> {
    const f = join(root, 'town', key ? `areas/${key}` : '', 'places.gen.json');
    return placeHouses.get(f) ?? placeHouses.set(f, new Set(json<{ places: { b?: string }[] }>(f)?.places.flatMap((p) => p.b ?? []) ?? [])).get(f)!;
}

/** What is known of tile `t` beside its data. */
export function knownOf(root: string, t: { id: string; tx: number; ty: number }): Known & { town: string } {
    const towns = townsOf(root), dir = join(root, 'town/tiles', t.id), looks = join(dir, 'looks.ts'), town = townOfTile(towns, t.tx, t.ty);
    // (its folder is read once: asking the disk about every house of the town is slow, on Windows most of all)
    const made = join(dir, 'buildings'), hand = new Set(existsSync(made) ? readdirSync(made).filter((id) => existsSync(join(made, id, 'building.tsx'))) : []);
    return {
        town, taken: housesWithPlaces(root, town), middle: fromMiddle(towns, t.tx, t.ty), village: !!town, hand: (id) => hand.has(id),
        looks: existsSync(looks) ? (createRequire(looks)(looks) as { looks: HouseLooks }).looks : undefined,
    };
}

export type Loaded = { t: GenTile; streets?: StreetData; hand: Set<string>; taken: ReadonlySet<string>; looks?: HouseLooks };
/** Tile `id` as the game has it, but for its lakes, clearings and benches; null where there is none. `fronts`: what the next one says of its strips (edgeWays.ts). */
export function loadedTile(root: string, id: string, fronts?: Known['fronts']): Loaded | null {
    const dir = join(root, 'town/tiles', id), gen = json<GenTile>(join(dir, 'tile.gen.json'));
    if (!gen) return null;
    const known = knownOf(root, gen), hand = new Set(gen.buildings.filter((b) => known.hand(b.id)).map((b) => b.id));
    const streets = json<StreetData>(join(dir, 'streets.gen.json'));
    const t = asLoaded(gen, known.town, { ...known, fronts, streets });
    return { t, streets: streets && gapsInBays(streets, t), hand, taken: known.taken, looks: known.looks };
}

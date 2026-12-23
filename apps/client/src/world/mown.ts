// Which open ground is mown and stays lawn far from any house: the map's parks, greens and golf courses, and the disc golf courses'
// fairways and the airfield's grass strip (town/mown.gen.json, made by tools/pipeline/src/build-mown.ts). For the tiles, the light ground and the mid blocks alike. Pure.
import { nearBox } from '../../../../packages/town-kit/src/open-ground.ts';
import file from '../../../../town/mown.gen.json' with { type: 'json' };

const { ids, beyond, fairways, strips } = file as { ids: Record<string, string>; beyond: { ring: number[] }[]; fairways: number[]; strips: { id: string; ring: number[] }[] };
type Bounds = Parameters<typeof nearBox>[0];

/** Whether an area of a tile (its `id`: the map's number, and which part of it) is mown. */
export const isMown = (id: string): boolean => id.replace(/[.:].*$/, '') in ids;

/** The fairways' circles felt in a box, as houses are (`Homes`). */
export function fairwaysNear(b: Bounds): number[] {
    const out: number[] = [];
    for (let i = 0; i < fairways.length; i += 3) if (nearBox(b, fairways[i]!, fairways[i + 1]!, fairways[i + 2]!)) out.push(fairways[i]!, fairways[i + 1]!, fairways[i + 2]!);
    return out;
}

const inBox = (rings: readonly { ring: number[] }[], { minX, maxX, minZ, maxZ }: Bounds) => rings.map(({ ring }) => Array.from({ length: ring.length / 2 }, (_, i): [number, number] => [ring[2 * i]!, ring[2 * i + 1]!]))
    .filter((r) => r.some((p) => p[0] >= minX) && r.some((p) => p[0] <= maxX) && r.some((p) => p[1] >= minZ) && r.some((p) => p[1] <= maxZ));
/** The outlines of what is mown where no tile is, those that reach into a box. */
export const mownBeyond = (b: Bounds) => inBox([...beyond, ...strips], b);
/** The airfield's grass strips that reach into a tile, as areas of it: the map has no grass there of its own. */
export const stripsIn = (b: Bounds) => inBox(strips, b).map((ring, i) => ({ id: `strip${i}`, kind: 'grass', ring, holes: [], mown: true as const }));

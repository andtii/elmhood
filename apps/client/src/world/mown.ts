// Which open ground is mown and stays lawn far from any house: the map's parks, greens and golf courses, and the disc golf courses'
// fairways (town/mown.gen.json, made by tools/pipeline/src/build-mown.ts). For the tiles, the light ground and the mid blocks alike. Pure.
import { nearBox } from '../../../../packages/town-kit/src/open-ground.ts';
import file from '../../../../town/mown.gen.json' with { type: 'json' };

const { ids, beyond, fairways } = file as { ids: Record<string, string>; beyond: { ring: number[] }[]; fairways: number[] };
type Bounds = Parameters<typeof nearBox>[0];

/** Whether an area of a tile (its `id`: the map's number, and which part of it) is mown. */
export const isMown = (id: string): boolean => id.replace(/[.:].*$/, '') in ids;

/** The fairways' circles felt in a box, as houses are (`Homes`). */
export function fairwaysNear(b: Bounds): number[] {
    const out: number[] = [];
    for (let i = 0; i < fairways.length; i += 3) if (nearBox(b, fairways[i]!, fairways[i + 1]!, fairways[i + 2]!)) out.push(fairways[i]!, fairways[i + 1]!, fairways[i + 2]!);
    return out;
}

/** The outlines of what is mown where no tile is, those that reach into a box. */
export function mownBeyond({ minX, maxX, minZ, maxZ }: Bounds): [number, number][][] {
    return beyond.map(({ ring }) => Array.from({ length: ring.length / 2 }, (_, i): [number, number] => [ring[2 * i]!, ring[2 * i + 1]!]))
        .filter((r) => r.some((p) => p[0] >= minX) && r.some((p) => p[0] <= maxX) && r.some((p) => p[1] >= minZ) && r.some((p) => p[1] <= maxZ));
}

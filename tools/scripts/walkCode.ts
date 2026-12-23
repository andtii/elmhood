// The townsfolk's walking and cycling networks (walknet.ts, ridenet.ts) as the modules the client imports (vite.config.ts, `walkNet`):
// one a town, with how many live there: as many to its homes as Älmhult's to its.
import { POPULATION, townPopulation } from '../../apps/client/src/townsfolk/plan.ts';
import { townKeys } from '../pipeline/src/town-tiles.ts';
import { buildRideNet } from './ridenet.ts';
import { buildWalkNet, readTown } from './walknet.ts';

const netsOf = (root: string, key: string) => {
    const { roads, tiles, places, opts } = readTown(root, key), walk = buildWalkNet(roads, tiles, places, opts);
    return { walk, ride: buildRideNet(roads, tiles), homes: walk.places.reduce((a, p) => a + (p.k === 'home' ? p.w : 0), 0) };
};

/** Makes the towns' modules one at a time, Älmhult's homes counted once. */
export function walkCoder(root: string): (key: string) => string {
    let homes = 0;
    return (key) => {
        const { walk, ride, homes: h } = netsOf(root, key);
        if (!key) homes = h; else homes ||= netsOf(root, '').homes;
        const people = key ? townPopulation(h, homes) : POPULATION;
        // JSON.parse of a string is read much quicker than the same object as code
        return `export default JSON.parse(${JSON.stringify(JSON.stringify({ walk, ride, people }))});`;
    };
}

/** All of them, by town ('': Älmhult). */
export function walkCodes(root: string): Map<string, string> {
    const code = walkCoder(root);
    return new Map(['', ...townKeys(root)].map((k) => [k, code(k)]));
}

// Taxås klint, the nature reserve by Möckeln north of Stenbrohult: what is there and where. What stands there is Länsstyrelsen's (the reserve's
// management plan of 2023: a table and wooden stairs down to the lake on the klint, piers of waste stone, a stone cist 6 m long just
// north-west of the farm, a table and a board at the parking); the trails are town/trails.gen.json's. Where exactly on the trail each
// stands is judged from the ground's shape. Pure, nothing Vite's: the light worker reads it.
import type { Site } from '../world/light/sites.ts';

type XZ = [number, number];
/** The trails that go through it (town/trails.gen.json). */
export const TAXAS_TRAILS = ['osm-r9803911', 'nv-30392562', 'nv-30392559'];
/** All of it lies in here. */
export const AREA = { minX: 1700, maxX: 2230, minZ: -9600, maxZ: -8250 };

export const KLINT = {
    /** the railing along the edge, open where the stairs begin */
    rails: [[[2093, -9440], [2087, -9433], [2084.5, -9418.3]], [[2084.5, -9415.7], [2086, -9404], [2092, -9396]]] as XZ[][],
    /** the wooden stairs, from the top down to the trail below */
    stairs: [[2085, -9417], [2028, -9418.6]] as [XZ, XZ],
    table: { x: 2094, z: -9427, yaw: 0.4 },
    bench: { x: 2089.5, z: -9407 },
    /** where one lands from the map, and faces: the lake */
    land: { x: 2088.3, z: -9411.5, yaw: Math.PI / 2 },
};
/** The old harbour's pier: from the shore out into Möckeln. */
export const PIER = { from: [1919, -9389.6] as XZ, to: [1872, -9393] as XZ, half: 1.6 };
/** The stone cist, its length along `yaw`. */
export const CIST = { x: 2131, z: -8824, yaw: 0.5, long: 6 };
/** The two places where the trails begin: a table each; the board is at the one by the farm. */
export const REST: { x: number; z: number; yaw: number; board?: { x: number; z: number; yaw: number } }[] = [
    { x: 2112, z: -8736, yaw: 0.2, board: { x: 2122, z: -8763, yaw: 0 } },
    { x: 1810, z: -8730, yaw: 1.1 },
];

/** No trees before the view, on the edge, on the stairs, and round the tables, the cist and the pier's landward end. */
export const TAXAS_CLEAR: Site = {
    where: [2088, -9417], pads: [],
    clear: [
        [[2099, -9438], [2099, -9398], [2084, -9396], [2050, -9392], [2022, -9402], [2022, -9434], [2050, -9442], [2084, -9440]],
        // (farther down the trees don't reach up to the view)
        [[1926, -9399], [1926, -9381], [1896, -9383], [1896, -9401]],
        [[2124, -8832], [2138, -8832], [2138, -8816], [2124, -8816]],
        ...REST.map(({ x, z }): XZ[] => [[x - 4, z - 4], [x + 4, z - 4], [x + 4, z + 4], [x - 4, z + 4]]),
    ],
};

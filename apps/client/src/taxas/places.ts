// Taxås klint, the nature reserve by Möckeln north of Stenbrohult: what is there and where. What stands there is Länsstyrelsen's (the reserve's
// management plan of 2023: a table on the klint, piers of waste stone, a stone cist 6 m long just
// north-west of the farm, a table and a board at the parking). The plan has wooden stairs down from the klint too: there are none today, a
// player who knows the place says. The trails are town/trails.gen.json's. Where exactly on the trail each
// stands is judged from the ground's shape. Pure, nothing Vite's: the light worker reads it.
import type { Site } from '../world/light/sites.ts';

type XZ = [number, number];
/** The trails that go through it (town/trails.gen.json). */
export const TAXAS_TRAILS = ['osm-r9803911', 'nv-30392562', 'nv-30392559'];
/** All of it lies in here. */
export const AREA = { minX: 1700, maxX: 2230, minZ: -9600, maxZ: -8250 };

export const KLINT = {
    /** the railing along the edge */
    rails: [[[2093, -9440], [2087, -9433], [2084.5, -9417], [2086, -9404], [2092, -9396]]] as XZ[][],
    /** what stands there is built beside this point on the edge */
    at: [2085, -9417] as XZ,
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

/** The open view from the railing over Möckeln (a player's wish): a fan 30 degrees to each side, down to the shore and out over the water. */
export const VIEW: XZ[] = [[2099, -9440], [2099, -9396], [2084, -9394], [1880, -9276], [1880, -9558], [2084, -9442]];

/** No trees before the view, on the edge, and round the tables and the cist (the pier's landward end lies in the view). */
export const TAXAS_CLEAR: Site = {
    where: [2088, -9417], pads: [],
    clear: [
        VIEW,
        [[2124, -8832], [2138, -8832], [2138, -8816], [2124, -8816]],
        ...REST.map(({ x, z }): XZ[] => [[x - 4, z - 4], [x + 4, z - 4], [x + 4, z + 4], [x - 4, z + 4]]),
    ],
};

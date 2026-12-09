// Rooms you can walk into on this tile (read by the client's hall layer, apps/client/src/hall/):
// the station's waiting hall, with the idea wall where anyone can put up a sticky note.
import type { GenTile } from '@elmhood/town-kit';
import { hallLayout, stationFrame, WALL_T } from './buildings/w50062075/hall.ts';

export function halls(tile: GenTile) {
    const g = tile.buildings.find((b) => b.id === 'w50062075');
    if (!g) return [];
    const f = stationFrame(g), h = hallLayout(g);
    const corner = (u: number, v: number): [number, number] => { const p = f.P(u, v, 0); return [p[0], p[2]]; };
    const vdir = f.dir(0, 1);
    return [{
        id: 'vanthallen',
        name: 'Vänthallen',
        floor: [corner(h.u0, h.v0), corner(h.u1, h.v0), corner(h.u1, h.v1), corner(h.u0, h.v1)],
        floorY: f.y0 + h.floor,
        ceilingY: f.y0 + h.ceiling,
        // on the north wall, facing south into the hall: its left edge (as you face it) is on the track side
        boards: [{
            id: 'vanthallen',
            origin: f.P(h.u0, h.board.width / 2, h.board.y),
            right: [-vdir[0], 0, -vdir[2]] as [number, number, number],
            width: h.board.width,
            height: h.board.height,
        }],
        doors: [{ centre: f.P(h.door, -f.W + WALL_T / 2, h.floor), along: f.dir(1, 0), width: h.doorW, height: h.doorH }],
        // the guard rail along the foot of the terrace (OSM w1446699176) opens in front of the hall's steps
        gaps: [{ x: f.P(h.door, -10.6, 0)[0], z: f.P(h.door, -10.6, 0)[2], r: 1.7 }],
    }];
}

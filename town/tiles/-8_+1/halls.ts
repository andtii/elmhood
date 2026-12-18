// OakValley bowling's hall (oakvalley.ts): the whole inside, its floor over the grass, the sliding
// doors in the east wall facing the car park. The lanes are the game's (games.json, section 59).
import type { GenTile } from '@elmhood/town-kit';
import type { Hall } from '../../../apps/client/src/hall/types.ts';
import { CEIL, DOOR_W, DOOR_Z, FLOOR, WALL, X0, X1, Z0, Z1 } from './oakvalley.ts';

export function halls(_tile: GenTile): Hall[] {
    const a = X0 + WALL, b = X1 - WALL, c = Z0 + WALL, d = Z1 - WALL;
    return [{
        id: 'oakvalley', name: 'OakValley bowling',
        floor: [[a, c], [b, c], [b, d], [a, d]], floorY: FLOOR, ceilingY: FLOOR + CEIL,
        boards: [],
        doors: [{ centre: [X1 - WALL / 2, FLOOR, DOOR_Z], along: [0, 0, 1], width: DOOR_W, height: 2.4 }],
        out: { x: X1 + 2.4, z: DOOR_Z, yaw: 1.571 },
    }];
}

// The loaded tiles a landing must look at (landing.ts): every tile within reach of the spot.
import { TILE_SIZE, tileId } from '@elmhood/protocol';
import type { GenTile } from '@elmhood/town-kit';
import { hasTile, tileData } from '../world/tileIndex.ts';
import { Obstacles, SEARCH, WALL, type LandingTile } from './landing.ts';
import { lightLanding } from '../world/light/state.ts';
import { groundWillBe } from '../world/light/lightPlan.ts';

/** The obstacles around (x, z), or null while a tile within reach is still loading. */
export function obstaclesAt(x: number, z: number): Obstacles | null {
    const reach = SEARCH + WALL + 10;
    const tiles: (GenTile | LandingTile)[] = [];
    const tx0 = Math.floor((x - reach) / TILE_SIZE), tx1 = Math.floor((x + reach) / TILE_SIZE);
    const ty0 = Math.floor(-(z + reach) / TILE_SIZE), ty1 = Math.floor(-(z - reach) / TILE_SIZE);
    for (let tx = tx0; tx <= tx1; tx++) for (let ty = ty0; ty <= ty1; ty++) {
        const id = tileId(tx, ty);
        const t = tileData.get(id), l = lightLanding.get(id);
        if (t) tiles.push(t);
        else if (hasTile(id) !== false) return null; // part of the town, not loaded yet, or its town's list isn't here yet: wait
        else if (l) tiles.push(l);                    // the light ground between the towns: its lakes and rails
        else if (groundWillBe(x, z) && tx === Math.floor(x / TILE_SIZE) && ty === Math.floor(-z / TILE_SIZE)) return null; // its cell is on its way
    }
    return new Obstacles(tiles, x, z, reach);
}

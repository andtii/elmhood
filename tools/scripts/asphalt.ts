// The asphalt the game draws, for tools: how far inside (or outside) the kerb a point is, anywhere
// in town, from the committed tiles and the client's own carriageway field (carriageway.ts), with
// the roads that are drawn apart (bridges and their ramps) added. Tiles are read as they are asked for.
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { carriageway, DRIVE } from '../../apps/client/src/world/ground/carriageway.ts';
import { tileId } from '../../packages/protocol/src/grid.ts';

const T = 250;

export function asphalt(town: string): (x: number, z: number) => number | null {
    const tiles = new Map<string, { at(x: number, z: number): number } | null>();
    const load = (tx: number, ty: number) => {
        const id = tileId(tx, ty), dir = join(town, 'tiles', id);
        if (!existsSync(join(dir, 'tile.gen.json'))) return null;
        const t = JSON.parse(readFileSync(join(dir, 'tile.gen.json'), 'utf8'));
        const s = existsSync(join(dir, 'streets.gen.json')) ? JSON.parse(readFileSync(join(dir, 'streets.gen.json'), 'utf8')) : {};
        const { fc, nDrive, parking, pavedAreas } = carriageway(t, s.aprons);
        let owner = nDrive + parking.length + 50;
        // (cut at the tile's edge: those of the tiles round it too)
        const round = [-1, 0, 1].flatMap((i) => [-1, 0, 1].map((j) => join(town, 'tiles', tileId(tx + i, ty + j), 'tile.gen.json'))).filter(existsSync);
        for (const r of round.flatMap((f) => JSON.parse(readFileSync(f, 'utf8')).roads)) if (r.h && DRIVE.has(r.kind) && r.pts.length > 1) fc.stampBand(r.pts, -r.width / 2, r.width / 2, owner++, 'round', 'round');
        for (const a of pavedAreas) if (a.level === 'island') fc.cutPolygon(a.ring, owner++);
        return fc;
    };
    return (x, z) => {
        const tx = Math.floor(x / T), ty = Math.floor(-z / T), key = `${tx},${ty}`;
        let f = tiles.get(key);
        if (f === undefined) tiles.set(key, f = load(tx, ty));
        return f ? -f.at(x, z) : null;
    };
}

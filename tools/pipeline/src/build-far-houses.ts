// The houses on the light ground (far-houses.ts): the region's OSM buildings (data/raw/region, pnpm run
// fetch-region, or only its buildings: pnpm run fetch-region buildings) outside the towns, within
// far-houses.ts's NEAR of a road drawn out there (town/far/r*.json, build-far-roads.ts: run that first)
// or of the line (town/line.gen.json). Written to town/far/h<bx>_<by>.json, one per far block that has
// any (committed: the raw data isn't). Deterministic: the same data give the same bytes.
//   node src/build-far-houses.ts [<px>_<py> ... | --new]   all blocks, only these, or only those with no file yet
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { RAW } from './paths.ts';
import { loadGrid, frame } from './proj.ts';
import { loadOsm } from './osm.ts';
import { genBuilding } from './buildings.ts';
import { inBox, type Region } from './region.ts';
import { BEYOND, farPieces, loadBorder, wanted, within } from './border.ts';
import { countryRoof, farHouses, Near, type FarHouse } from './far-houses.ts';

const root = join(import.meta.dirname, '../../..');
const region: Region = JSON.parse(readFileSync(join(root, 'town/region.json'), 'utf8'));
const border = loadBorder();
const tiles = new Set(readdirSync(join(root, 'town/tiles')).filter((d) => existsSync(join(root, 'town/tiles', d, 'tile.gen.json'))));
const id = (tx: number, ty: number) => `${tx < 0 ? '-' : '+'}${Math.abs(tx)}_${ty < 0 ? '-' : '+'}${Math.abs(ty)}`;

// the roads drawn out there (points in dm) and the line
const near = new Near();
for (const n of readdirSync(join(root, 'town/far'))) {
    if (!/^r-?\d+_-?\d+\.json$/.test(n)) continue;
    for (const r of (JSON.parse(readFileSync(join(root, 'town/far', n), 'utf8')) as { roads: { p: number[] }[] }).roads)
        for (let k = 0; k + 3 < r.p.length; k += 2) near.add(r.p[k]! / 10, r.p[k + 1]! / 10, r.p[k + 2]! / 10, r.p[k + 3]! / 10);
}
for (const e of (JSON.parse(readFileSync(join(root, 'town/line.gen.json'), 'utf8')) as { edges: { pts: [number, number, number][] }[] }).edges)
    for (let k = 0; k + 1 < e.pts.length; k++) near.add(e.pts[k]![0], e.pts[k]![2], e.pts[k + 1]![0], e.pts[k + 1]![2]);

// the region's buildings, piece by piece; their base isn't known here (the light ground gives it)
const f = frame(loadGrid()), flat = { source: 'none', height: () => 0 };
const want = wanted(process.argv, (id) => join(root, 'town/far', `h${id}.json`));
let pieces = 0;
function* buildings() {
    for (const p of farPieces(region, border)) {
        if (!want(p.id)) continue;
        const whole = join(RAW, 'region', `osm_${p.id}.json`), only = join(RAW, 'region', `buildings_${p.id}.json`);
        const raw = existsSync(whole) ? whole : only;
        if (!existsSync(raw)) { console.log(`houses ${p.id}: not fetched yet`); continue; }
        pieces++;
        for (const a of loadOsm(f.lonLatToWorld, raw).areas) {
            if (!a.tags.building) continue;
            const b = genBuilding(a, flat);
            if (b && within(border, b.obb.cx, b.obb.cz, BEYOND.houses)) yield countryRoof(b, a.tags['roof:shape'] !== undefined);
        }
    }
}
const made = new Set([...farPieces(region, border)].filter((p) => want(p.id)).map((p) => p.id));
const blocks = farHouses(buildings(), near, (x, z) => region.towns.some((t) => inBox(t, x, z)), (tx, ty) => tiles.has(id(tx, ty)));

const far = new Set(readdirSync(join(root, 'town/far')).filter((n) => /^f-?\d+_-?\d+\.bin$/.test(n)).map((n) => n.slice(1, -4)));
const file = (list: FarHouse[]) => JSON.stringify({ note: 'Houses on the light ground in this far block: tools/pipeline/src/build-far-houses.ts. Never by hand.', houses: list }) + '\n';
let bytes = 0, files = 0, houses = 0;
for (const n of readdirSync(join(root, 'town/far'))) if (/^h-?\d+_-?\d+\.json$/.test(n) && !blocks.has(n.slice(1, -5)) && want(n.slice(1, -5))) console.log(`houses: ${n} has no houses now (left; remove it by hand)`);
for (const [k, list] of [...blocks].sort((a, b) => a[0].localeCompare(b[0]))) {
    if (!far.has(k) || !made.has(k)) continue;
    const text = file(list);
    writeFileSync(join(root, 'town/far', `h${k}.json`), text);
    bytes += text.length; files++; houses += list.length;
}
console.log(`houses: ${houses} in ${files} blocks from ${pieces} pieces, ${(bytes / 1024).toFixed(0)} kB -> town/far/h*.json`);

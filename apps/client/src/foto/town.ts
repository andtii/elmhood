// The town as the photo page knows it: the buildings' outlines (tile by tile, as they come into
// view), addresses, and the map picture. No three.js: the page must open fast on a phone outdoors.
import { buildingAt, frontSide, tileId, tileOfWorld, type Pt } from '@elmhood/protocol';

export type House = { id: string; footprint: Pt[]; address?: string; name?: string; kind: string };
type Tile = { buildings: House[] };
type Address = { a: string; x: number; z: number; sx: number; sz: number; b?: string };

const loaders = import.meta.glob<Tile>('../../../../town/tiles/*/tile.gen.json', { import: 'default' });
const houses = new Map<string, House[]>();
const asked = new Set<string>();
/** Called when more of the town has loaded (set by the page: draw it). */
export const town = { changed: () => {} };

/** The houses of the tiles between two corners that have loaded; the others start loading. */
export function housesIn(minX: number, minZ: number, maxX: number, maxZ: number): House[] {
    const a = tileOfWorld(minX, maxZ), b = tileOfWorld(maxX, minZ), out: House[] = [];
    for (let ty = a.ty; ty <= b.ty; ty++) for (let tx = a.tx; tx <= b.tx; tx++) {
        const id = tileId(tx, ty), have = houses.get(id);
        if (have) out.push(...have);
        else if (!asked.has(id)) {
            asked.add(id);
            const load = loaders[`../../../../town/tiles/${id}/tile.gen.json`];
            // without signal it is asked for again the next time it is in view
            load?.().then((t) => { houses.set(id, t.buildings); town.changed(); }, () => { asked.delete(id); });
        }
    }
    return out;
}

/** The loaded house somebody at (x, z) most likely means. */
export function houseNear(x: number, z: number, bearing?: number, reach = 40): House | null {
    return buildingAt(housesIn(x - reach, z - reach, x + reach, z + reach), x, z, bearing, reach);
}
export function houseById(id: string): House | null {
    for (const list of houses.values()) for (const h of list) if (h.id === id) return h;
    return null;
}

let addresses: Address[] = [];
let names = new Map<string, string>();
let streets: { s: string; x: number; z: number; len: number }[] = [];
export const loadAddresses = (): Promise<void> => Promise.all([import('../../../../town/addresses.gen.json'), import('../../../../town/places.gen.json')]).then(([m, p]) => {
    const d = (m.default ?? m) as unknown as { addresses: Address[]; streets: typeof streets };
    addresses = d.addresses;
    streets = d.streets;
    // the shop in a house is what people call it, when there is only one
    const places = ((p.default ?? p) as unknown as { places: { name: string; b?: string }[] }).places;
    for (const x of places) if (x.b) names.set(x.b, names.has(x.b) ? '' : x.name);
}, () => {});
export const streetNames = () => streets;

/** What people call a house: its name, its address, or the nearest address. */
export function labelOf(h: House): string {
    const a = h.address ?? addresses.find((x) => x.b === h.id)?.a;
    const n = h.name ?? names.get(h.id);
    if (n) return a ? `${n}, ${a}` : n;
    if (a) return a;
    const [x, z] = h.footprint[0];
    return labelAt(x, z);
}
export function labelAt(x: number, z: number): string {
    let best = '', d = 150;
    for (const a of addresses) { const e = Math.hypot(a.x - x, a.z - z); if (e < d) { d = e; best = a.a; } }
    return best ? `Nära ${best}` : 'En plats';
}

/** The side facing the street of its address, or null when it has none. */
export function frontOf(h: House): number | null {
    const a = addresses.find((x) => x.b === h.id);
    return a ? frontSide(h.footprint, a.sx, a.sz) : null;
}

// ---------------------------------------------------------------- the map picture (tools/scripts/mapimage.ts)

export type Manifest = {
    minX: number; minZ: number; maxX: number; maxZ: number;
    overview: { file: string; mpp: number; w: number; h: number };
    chunk: { size: number; mpp: number; cols: number; rows: number; files: string[] };
};
const BASE = `${import.meta.env.BASE_URL}map/`;
export const loadManifest = async (): Promise<Manifest | null> => {
    try { const r = await fetch(`${BASE}manifest.json`); return r.ok ? ((await r.json()) as Manifest) : null; } catch { return null; }
};

const pictures = new Map<string, HTMLImageElement>();
/** A picture of the map, or null until it has loaded. */
export function picture(file: string): HTMLImageElement | null {
    let img = pictures.get(file);
    if (!img) {
        img = new Image();
        img.onload = () => town.changed();
        img.onerror = () => { pictures.delete(file); };
        img.src = BASE + file;
        pictures.set(file, img);
        // a phone keeps the last few
        if (pictures.size > 14) { const [k] = pictures.keys(); if (k !== file) pictures.delete(k!); }
    }
    return img.complete && img.naturalWidth ? img : null;
}

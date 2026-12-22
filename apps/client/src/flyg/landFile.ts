// The whole kommun as the flying game has it, in one file: heights, what the land is, the houses, the roads
// and the line. Made at build time from town/ (tools/scripts/flygland.ts), read here. Pure: no DOM, no three.
//
// Layout: u32 length of the head, the head (JSON, LandHead), then the parts one after another, each on 4 bytes.

export type Part = { at: number; len: number };
/** A house: its ring [x, z, …] in cm from the middle of its box, and what town-kit needs to put it up. */
export type LandHouse = { k: string; p: number[]; b: number; g: number; h: number; l: number; r: string; rh: number; ra?: number; o: [number, number, number, number, number]; a: number; wall: number; roof: number };
/** A road or a rail: its kind (WAY), how wide, its points [x, z, …] in dm. */
export type LandWay = { k: number; w: number; p: number[] };
export type LandHead = {
    /** the region: its north-west corner, and how many samples and pixels there are */
    minX: number; minZ: number; maxX: number; maxZ: number;
    far: { step: number; w: number; h: number; lo: number; k: number };
    land: { mpp: number; w: number; h: number };
    /** the towns' tiles: `slots` [tx, ty] in the order they lie in the atlas, `across` of them side by side */
    towns: { across: number; slots: [number, number][]; n: number; step: number; px: number; mpp: number };
    parts: Record<'far' | 'land' | 'townH' | 'townL' | 'things', Part>;
};
export type LandThings = { houses: LandHouse[]; ways: LandWay[]; /** garden and street trees: x, z in dm, size in % */ trees: number[]; border: number[][]; places: { name: string; x: number; z: number; r: number }[] };
export type Land = { head: LandHead; far: Uint16Array; land: Uint8Array; townH: Uint16Array; townL: Uint8Array; things: LandThings };

/** Heights are told in this many metres a step, from `lo`. */
export const H_STEP = 0.005;
/** What a way is. */
export const WAY = { path: 0, street: 1, main: 2, rail: 3 } as const;
/** What the land is, as the map's classes have it (tools/scripts/mapimage.ts). */
export const LAND = { open: 0, homes: 1, works: 2, forest: 3, grass: 4, pitch: 5, cemetery: 6, farm: 7, sand: 8, paved: 9, railway: 10, platform: 11, water: 12 } as const;

/** Each row as the steps from one sample to the next: packs to a third. */
export function toSteps(a: Uint16Array, w: number) { const o = new Uint16Array(a.length); for (let i = 0; i < a.length; i++) o[i] = i % w ? a[i]! - a[i - 1]! : a[i]!; return o; }
export function fromSteps(a: Uint16Array, w: number) { for (let i = 0; i < a.length; i++) if (i % w) a[i] = a[i]! + a[i - 1]!; return a; }

export function readLand(buf: ArrayBuffer): Land {
    const n = new DataView(buf).getUint32(0, true), head = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, n))) as LandHead;
    const from = (n + 7) & ~3, at = (p: Part) => from + p.at, P = head.parts;
    return {
        head,
        far: fromSteps(new Uint16Array(buf, at(P.far), P.far.len / 2), head.far.w), land: new Uint8Array(buf, at(P.land), P.land.len),
        townH: fromSteps(new Uint16Array(buf, at(P.townH), P.townH.len / 2), head.towns.n), townL: new Uint8Array(buf, at(P.townL), P.townL.len),
        things: JSON.parse(new TextDecoder().decode(new Uint8Array(buf, at(P.things), P.things.len))) as LandThings,
    };
}

export function writeLand(head: Omit<LandHead, 'parts'>, parts: Record<keyof LandHead['parts'], Uint8Array>): Uint8Array {
    const table = {} as LandHead['parts']; let at = 0;
    for (const [k, b] of Object.entries(parts) as [keyof LandHead['parts'], Uint8Array][]) { table[k] = { at, len: b.length }; at += (b.length + 3) & ~3; }
    const text = new TextEncoder().encode(JSON.stringify({ ...head, parts: table })), from = (text.length + 7) & ~3, out = new Uint8Array(from + at);
    new DataView(out.buffer).setUint32(0, text.length, true); out.set(text, 4);
    for (const [k, b] of Object.entries(parts) as [keyof LandHead['parts'], Uint8Array][]) out.set(b, from + table[k].at);
    return out;
}

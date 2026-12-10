// Address / street / place search over town/addresses.gen.json and town/places.gen.json (loaded
// lazily). Places are found by name and by what they are ("frisör").
import { placeWord, type TownPlace } from '@elmhood/protocol';
import { loadPlaces } from '../places/store.ts';

type Address = { a: string; x: number; z: number; sx: number; sz: number; yaw: number; b?: string };
type Street = { s: string; x: number; z: number; yaw: number; len: number };
type Place = { n: string; kind: string; x: number; z: number };
type Index = { addresses: Address[]; streets: Street[]; places: Place[] };

export type Hit = { label: string; kind: 'address' | 'street' | 'place'; detail: string; x: number; z: number; yaw: number; key: string;
    /** what else finds it (what kind of place it is) */
    also?: string;
    place?: TownPlace };

let index: Promise<Hit[]> | null = null;

const norm = (s: string) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');

/** A shop, café … in the search: you land in front of its door, facing it. */
export function placeHit(p: TownPlace): Hit {
    const word = placeWord(p), d = p.door;
    const at = d ? { x: d.x + 3 * d.nx, z: d.z + 3 * d.nz, yaw: Math.atan2(d.nx, d.nz) } : { x: p.x, z: p.z + 3, yaw: 0 };
    return { label: p.name, kind: 'place', detail: word, ...at, key: norm(p.name), also: norm(word), place: p };
}

export function loadIndex(): Promise<Hit[]> {
    index ??= Promise.all([import('../../../../town/addresses.gen.json'), loadPlaces()]).then(([m, towns]) => {
        const d = (m.default ?? m) as unknown as Index;
        const hits: Hit[] = [];
        for (const a of d.addresses) hits.push({ label: a.a, kind: 'address', detail: 'address', x: a.sx, z: a.sz, yaw: a.yaw, key: norm(a.a) });
        for (const s of d.streets) hits.push({ label: s.s, kind: 'street', detail: 'street', x: s.x, z: s.z, yaw: s.yaw, key: norm(s.s) });
        const named = new Set(towns.map((p) => norm(p.name)));
        for (const p of towns) hits.push(placeHit(p));
        for (const p of d.places) if (!named.has(norm(p.n))) hits.push({ label: p.n, kind: 'place', detail: p.kind.replace(/_/g, ' '), x: p.x, z: p.z + 12, yaw: 0, key: norm(p.n) });
        return hits;
    });
    return index;
}

const RANK = { address: 0, street: 1, place: 2 };

export function search(hits: Hit[], query: string, limit = 8): Hit[] {
    const q = norm(query.trim());
    if (!q) return [];
    const run = (tokens: string[], streetsFirst = false) => hits
        .filter((h) => tokens.every((t) => h.key.includes(t) || h.also?.includes(t)))
        .map((h) => ({ h, score: (h.key.startsWith(tokens[0]) ? 0 : 10) + (h.key === q ? -20 : 0) + (streetsFirst && h.kind === 'street' ? -5 : RANK[h.kind]) + h.key.length / 100 }))
        .sort((a, b) => a.score - b.score)
        .slice(0, limit)
        .map((x) => x.h);
    const tokens = q.split(/\s+/);
    const found = run(tokens);
    if (found.length) return found;
    // "Storgatan 99" with no mapped number 99: offer the street itself
    const words = tokens.filter((t) => !/\d/.test(t));
    return words.length ? run(words, true).map((h) => ({ ...h, detail: `${h.detail} · number not mapped` })) : [];
}

/** Resolves ?at=<address|street|place> from the page URL. */
export async function fromUrl(): Promise<Hit | null> {
    const params = new URLSearchParams(location.search);
    const pos = params.get('pos')?.split(',').map(Number); // ?pos=x,z[,yaw] in world metres
    if (pos && pos.length >= 2 && pos.every(Number.isFinite))
        return { label: 'position', kind: 'place', detail: '', x: pos[0], z: pos[1], yaw: pos[2] ?? 0, key: '' };
    const at = params.get('at');
    if (!at) return null;
    return search(await loadIndex(), at, 1)[0] ?? null;
}

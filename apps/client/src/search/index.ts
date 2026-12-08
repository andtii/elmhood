// Address / street / place search over town/addresses.gen.json (loaded lazily).
type Address = { a: string; x: number; z: number; sx: number; sz: number; yaw: number; b?: string };
type Street = { s: string; x: number; z: number; yaw: number; len: number };
type Place = { n: string; kind: string; x: number; z: number };
type Index = { addresses: Address[]; streets: Street[]; places: Place[] };

export type Hit = { label: string; kind: 'address' | 'street' | 'place'; detail: string; x: number; z: number; yaw: number; key: string };

let index: Promise<Hit[]> | null = null;

const norm = (s: string) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');

export function loadIndex(): Promise<Hit[]> {
    index ??= import('../../../../town/addresses.gen.json').then((m) => {
        const d = (m.default ?? m) as unknown as Index;
        const hits: Hit[] = [];
        for (const a of d.addresses) hits.push({ label: a.a, kind: 'address', detail: 'address', x: a.sx, z: a.sz, yaw: a.yaw, key: norm(a.a) });
        for (const s of d.streets) hits.push({ label: s.s, kind: 'street', detail: 'street', x: s.x, z: s.z, yaw: s.yaw, key: norm(s.s) });
        for (const p of d.places) hits.push({ label: p.n, kind: 'place', detail: p.kind.replace(/_/g, ' '), x: p.x, z: p.z + 12, yaw: 0, key: norm(p.n) });
        return hits;
    });
    return index;
}

const RANK = { address: 0, street: 1, place: 2 };

export function search(hits: Hit[], query: string, limit = 8): Hit[] {
    const q = norm(query.trim());
    if (!q) return [];
    const run = (tokens: string[], streetsFirst = false) => hits
        .filter((h) => tokens.every((t) => h.key.includes(t)))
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

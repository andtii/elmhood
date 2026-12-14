// The names between the towns (town/far/names.json, tools/pipeline/src/far-names.ts) as the map's labels:
// lakes and villages first, then hamlets, roads, single farms; each from its own zoom, so few show zoomed
// out. Drawn after the towns' own labels, which win where they meet. Pure, tested.

export type FarNames = {
    places: { n: string; k: string; x: number; z: number; s: number }[];
    roads: { n: string; x: number; z: number; a: number; s: number }[];
};
export type FarLabel = { text: string; x: number; z: number; angle: number; tier: number; font: string; colour: string; minScale: number };

const FONT = 'Nunito, system-ui, sans-serif';

export function farLabels(d: FarNames): FarLabel[] {
    const out: FarLabel[] = [];
    for (const p of d.places) {
        const water = p.k === 'water', village = p.k === 'village', hamlet = p.k === 'hamlet';
        out.push({
            text: p.n, x: p.x, z: p.z, angle: 0, minScale: p.s,
            tier: water ? (p.s <= 0.03 ? 0 : 2) : village ? 0 : hamlet ? 1 : 3,
            font: water ? `italic 500 12px ${FONT}` : village ? `700 13px ${FONT}` : hamlet ? `600 12px ${FONT}` : `500 11px ${FONT}`,
            colour: water ? '#3a6d9a' : village || hamlet ? '#2c2c34' : '#4d4d55',
        });
    }
    for (const r of d.roads) out.push({ text: r.n, x: r.x, z: r.z, angle: r.a, tier: 2, minScale: r.s, font: `italic 500 11px ${FONT}`, colour: '#4d4d55' });
    // the important first (they win where labels would overlap), then those shown from farther out
    return out.toSorted((p, q) => p.tier - q.tier || p.minScale - q.minScale);
}

// Sites: a building or a few standing out on the light ground between the towns, where there are no tiles
// (a church by the road, a farm by the line). A site is plain data in town/sites/<name>/site.ts: the pads
// its buildings stand on (the light cell's ground levelled to them, easing back into the land round them)
// and the places kept clear of the cell's trees. Its building is town/sites/<name>/building.ts (siteBuild.ts),
// drawn and made solid by the cell its `where` lies in; its landmark.ts, if any, is seen from afar
// (Landmarks.tsx). Pure, and nothing Vite's own: the light worker and the pipeline's tests read it as
// well. The sites themselves are found in siteData.ts.
/** A light cell's side (m): lightWork.ts's LIGHT, written here so the two don't import each other. */
const LIGHT = 250;

export type Ring = [number, number][];
/** Ground levelled to `y` inside `ring` (world x, z), easing back to the land over `ease` m outside it. Without
 *  `y` it is the land's mean height at the ring's corners (the same in every cell it reaches). */
export type Pad = { ring: Ring; y?: number; ease?: number };
export type Site = {
    /** where its building stands (world x, z): the cell this lies in draws it and its collider */
    where: [number, number];
    pads: Pad[];
    /** rings kept clear of trees (its pads are too, with CLEAR_PAD m round them) */
    clear?: Ring[];
};

/** How far a pad's ground eases back into the land by default (m), and how far round it no tree stands. */
export const EASE = 6, CLEAR_PAD = 3;

export function insideRing(ring: Ring, x: number, z: number): boolean {
    let c = false;
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
        const [xi, zi] = ring[i]!, [xj, zj] = ring[j]!;
        if ((zi > z) !== (zj > z) && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) c = !c;
    }
    return c;
}

/** How far (x, z) is outside `ring` (0 inside it). */
export function outside(ring: Ring, x: number, z: number): number {
    if (insideRing(ring, x, z)) return 0;
    let m = Infinity;
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
        const [ax, az] = ring[j]!, [bx, bz] = ring[i]!, dx = bx - ax, dz = bz - az, l = dx * dx + dz * dz;
        const t = l ? Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / l)) : 0;
        m = Math.min(m, Math.hypot(ax + t * dx - x, az + t * dz - z));
    }
    return m;
}

const box = (rings: Ring[], r: number) => {
    let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
    for (const g of rings) for (const [x, z] of g) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); }
    return { x0: x0 - r, x1: x1 + r, z0: z0 - r, z1: z1 + r };
};

/** The sites whose pads, their easing or their clearings reach into cell (tx, ty). */
export function sitesNear(sites: Iterable<Site>, tx: number, ty: number): Site[] {
    const x0 = tx * LIGHT, z0 = -(ty + 1) * LIGHT, out: Site[] = [];
    for (const s of sites) {
        const r = Math.max(EASE, ...s.pads.map((p) => p.ease ?? EASE), CLEAR_PAD) + 1;
        const b = box([...s.pads.map((p) => p.ring), ...(s.clear ?? [])], r);
        if (b.x1 >= x0 && b.x0 <= x0 + LIGHT && b.z1 >= z0 && b.z0 <= z0 + LIGHT) out.push(s);
    }
    return out;
}

/** The cell a site belongs to: the one its `where` lies in. */
export const siteCell = (s: Site) => ({ tx: Math.floor(s.where[0] / LIGHT), ty: Math.floor(-s.where[1] / LIGHT) });

/** A pad's level: its own `y`, or the land's mean at its ring's corners. */
export const padLevel = (p: Pad, land: (x: number, z: number) => number) => p.y ?? p.ring.reduce((a, [x, z]) => a + land(x, z), 0) / p.ring.length;

const smooth = (t: number) => t * t * (3 - 2 * t);

/** The ground `h` at (x, z) with the pads of `sites` over it (`levels`: each pad's level, in the order of sites and pads). */
export function padded(sites: Site[], levels: number[], x: number, z: number, h: number): number {
    let k = 0;
    for (const s of sites) for (const p of s.pads) {
        const y = levels[k++]!, e = p.ease ?? EASE, d = outside(p.ring, x, z);
        if (d === 0) return y;
        if (d < e) h = y + (h - y) * smooth(d / e);
    }
    return h;
}

/** Is (x, z) kept clear of trees by one of `sites`: on a pad or within CLEAR_PAD of one, or in a clearing? */
export function cleared(sites: Site[], x: number, z: number): boolean {
    for (const s of sites) {
        if (s.pads.some((p) => outside(p.ring, x, z) < CLEAR_PAD)) return true;
        if (s.clear?.some((r) => insideRing(r, x, z))) return true;
    }
    return false;
}

/** A far block's side (m): the light worker makes a cell from the block the cell lies in (lightJob.ts). */
const BLOCK = 5000;

/** What is wrong with a site's pads: a pad without its own `y` that reaches cells in two far blocks would get its
 *  level from each block's land, one per cell, and not meet itself; such a pad needs a `y`. */
export function padProblems(s: Site): string[] {
    const out: string[] = [];
    s.pads.forEach((p, k) => {
        if (p.y !== undefined) return;
        const b = box([p.ring], (p.ease ?? EASE) + 1), blocks = new Set<string>();
        for (let tx = Math.floor(b.x0 / LIGHT); tx <= Math.floor(b.x1 / LIGHT); tx++) for (let ty = Math.floor(-b.z1 / LIGHT); ty <= Math.floor(-b.z0 / LIGHT); ty++)
            blocks.add(`${Math.floor((tx * LIGHT + 1) / BLOCK)}_${Math.floor(((ty + 1) * LIGHT - 1) / BLOCK)}`);
        if (blocks.size > 1) out.push(`pad ${k} reaches cells of ${blocks.size} far blocks (${[...blocks].join(', ')}): give it a y`);
    });
    return out;
}

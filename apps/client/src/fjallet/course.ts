// Paradisfjället: the big hill behind the portal at Paradisbacken's top (AGENTS.md section 54). A world
// of its own, never part of the town: one long run down a mountain, 1.7 km and some 370 m of drop, with
// a fast start, a snowpark (kickers, rails, boxes), a halfpipe, a canyon with a gap, a line of big
// tables, banked turns and the finish. Pure: the ground's height anywhere, the jumps in it, the rails
// and the rings, all from the same numbers, so the drawing and the riding agree.
//
// The run goes down along -z: `s` (m from the top) is -z, `d` (m) is x less the middle line `mid(s)`.

export type Kind = 'roller' | 'kicker' | 'table' | 'gap';
/** A jump in the snow, part of the ground: `s0` where its ramp starts, `len` the ramp, `h` its lip
 *  over the snow, `table` the flat top's length, `land` the landing's length; `d` and `w` across. */
export type Bump = { kind: Kind; s0: number; len: number; h: number; d: number; w: number; table?: number; land?: number };
/** Something to grind: from `a` to `b` (s, d, height over the snow), a round `rail` or a flat `box`. */
export type Rail = { kind: 'rail' | 'box'; a: [number, number, number]; b: [number, number, number] };
/** A ring to fly or ride through for speed: its middle (s, d, height over the snow) and radius. */
export type Ring = { s: number; d: number; h: number; r: number };
/** A stretch of the run: its name for the banner, where it starts, its drop per metre and width. */
export type Section = { name: string; s: number; grade: number; width: number; pipe?: boolean };

export const LENGTH = 1700;
/** Where the finish line is. */
export const FINISH = 1640;
/** Where one starts, on the flat at the top. */
export const START = 18;

export const SECTIONS: Section[] = [
    { name: 'Toppen', s: 0, grade: 0.05, width: 40 },
    { name: 'Störtloppet', s: 40, grade: 0.3, width: 36 },
    { name: 'Snöparken', s: 260, grade: 0.16, width: 56 },
    { name: 'Snöparken', s: 560, grade: 0.24, width: 40 },
    { name: 'Halfpipen', s: 620, grade: 0.17, width: 12, pipe: true },
    { name: 'Ravinen', s: 830, grade: 0.29, width: 24 },
    { name: 'Storhoppen', s: 1010, grade: 0.23, width: 40 },
    { name: 'Doserna', s: 1250, grade: 0.27, width: 30 },
    { name: 'Målrakan', s: 1500, grade: 0.12, width: 46 },
    { name: 'Målet', s: 1650, grade: 0.02, width: 60 },
];

/** The section at `s`. */
export function sectionAt(s: number): Section {
    let at = SECTIONS[0]!;
    for (const x of SECTIONS) if (s >= x.s) at = x;
    return at;
}

const smooth = (t: number) => { const u = Math.min(1, Math.max(0, t)); return u * u * (3 - 2 * u); };
/** A number that eases from one section's to the next over `blend` m before the next one starts. */
function eased(s: number, of: (x: Section) => number, blend: number): number {
    for (let i = 0; i < SECTIONS.length; i++) {
        const x = SECTIONS[i]!, nx = SECTIONS[i + 1];
        if (!nx || s < nx.s) {
            if (nx && s > nx.s - blend) return of(x) + (of(nx) - of(x)) * smooth((s - (nx.s - blend)) / blend);
            return of(x);
        }
    }
    return of(SECTIONS[SECTIONS.length - 1]!);
}

// the height of the run's middle, a metre at a time
const STEP = 1;
const BASE: number[] = (() => {
    const out = [0];
    for (let i = 1; i <= LENGTH + 200; i++) out.push(out[i - 1]! - eased(i * STEP, (x) => x.grade, 30) * STEP);
    return out;
})();
const TOP = 0;
/** The run's middle at `s`, before its rollers and jumps (m; 0 at the top). */
export function baseAt(s: number): number {
    if (s <= 0) return TOP - s * 0.05;
    const i = Math.min(BASE.length - 2, Math.floor(s / STEP)), f = s / STEP - i;
    return BASE[i]! + (BASE[i + 1]! - BASE[i]!) * f;
}
export const DROP = -baseAt(LENGTH);

/** How far the run's middle is from x = 0 at `s`: it winds, less where the park and the pipe are. */
export function mid(s: number): number {
    const calm = s > 250 && s < 840 ? 0.25 : 1;
    return calm * (22 * Math.sin(s / 150) + 9 * Math.sin(s / 61 + 1.3)) + (1 - calm) * 0;
}
export const widthAt = (s: number) => eased(s, (x) => x.width, 25);

/** The halfpipe: its flat bottom's half width, its walls' radius and where it begins and ends. */
export const PIPE = { from: 630, to: 820, half: 6, r: 5.4, ease: 12 };
const pipeShare = (s: number) => smooth((s - PIPE.from + PIPE.ease) / PIPE.ease) * (1 - smooth((s - PIPE.to) / PIPE.ease));

/** The cross profile: how high the snow is `a` m outside the run's flat part. */
function side(a: number, s: number): number {
    if (a <= 0) return 0;
    const bank = 0.035 * a * a + 0.1 * a;
    const k = pipeShare(s);
    if (k <= 0) return bank;
    // a quarter circle up to its lip (nearly upright), a flat deck, then the bank behind
    const R = PIPE.r, top = R * 0.985;
    let wall: number;
    if (a < top) wall = R - Math.sqrt(R * R - a * a);
    else if (a < R + 3) wall = R - Math.sqrt(R * R - top * top) + (a - top) * 0.02;
    else wall = R + 0.035 * (a - R - 3) ** 2 + 0.1 * (a - R - 3);
    return bank + (wall - bank) * k;
}

// ---------- the jumps, rails and rings ----------

export const BUMPS: Bump[] = [];
export const RAILS: Rail[] = [];
export const RINGS: Ring[] = [];
(() => {
    // rollers down the first run
    for (let s = 70; s < 240; s += 34) BUMPS.push({ kind: 'roller', s0: s, len: 14, h: 1.1, d: ((s / 34) % 2 ? -6 : 7), w: 26 });
    RINGS.push({ s: 160, d: 0, h: 2.8, r: 2.6 }, { s: 228, d: -4, h: 2.8, r: 2.6 });
    // the snowpark: three lines of kickers, small to big, from left to right, and the rails between
    const park = [[285, -15, 1.0], [285, 0, 1.6], [285, 15, 2.3], [360, -15, 1.2], [360, 0, 2.0], [360, 15, 2.8], [450, -15, 1.4], [450, 0, 2.4], [450, 15, 3.2]] as const;
    for (const [s0, d, h] of park) BUMPS.push({ kind: 'kicker', s0, len: 4 + h * 1.6, h, d, w: 6 + h });
    // between the kicker rows: a long rail, a down box, a kinked rail, wide boxes
    RAILS.push({ kind: 'rail', a: [318, -8, 0.6], b: [340, -8, 0.7] });
    RAILS.push({ kind: 'box', a: [318, 8, 0.4], b: [334, 8, 0.4] });
    RAILS.push({ kind: 'rail', a: [400, -20, 0.7], b: [412, -20, 0.7] });
    RAILS.push({ kind: 'rail', a: [412, -20, 0.7], b: [424, -20, 1.4] });
    RAILS.push({ kind: 'box', a: [398, -4, 0.45], b: [420, -4, 0.45] });
    RAILS.push({ kind: 'rail', a: [400, 8, 0.8], b: [426, 14, 0.8] });
    RAILS.push({ kind: 'box', a: [500, -10, 0.5], b: [526, -10, 0.5] });
    RAILS.push({ kind: 'rail', a: [500, 10, 0.7], b: [530, 10, 0.7] });
    RAILS.push({ kind: 'rail', a: [538, 0, 1.2], b: [556, 0, 0.5] });
    RINGS.push({ s: 300, d: 0, h: 7.5, r: 3 }, { s: 377, d: 15, h: 10, r: 3.2 }, { s: 468, d: 0, h: 8.5, r: 3 });
    // the canyon: a gap over a ravine, its lip high, the landing down the far side
    BUMPS.push({ kind: 'gap', s0: 900, len: 10, h: 3.2, d: 0, w: 14, land: 26 });
    RINGS.push({ s: 924, d: 0, h: 9, r: 3.4 });
    // the big tables: three, each bigger
    BUMPS.push({ kind: 'table', s0: 1040, len: 9, h: 2.6, d: 0, w: 14, table: 8, land: 16 });
    BUMPS.push({ kind: 'table', s0: 1110, len: 11, h: 3.4, d: 0, w: 16, table: 12, land: 20 });
    BUMPS.push({ kind: 'table', s0: 1190, len: 13, h: 4.4, d: 0, w: 18, table: 14, land: 24 });
    RINGS.push({ s: 1068, d: 0, h: 7, r: 3 }, { s: 1146, d: 0, h: 9, r: 3 }, { s: 1236, d: 0, h: 11, r: 3.2 });
    // the banked turns: rollers and rings
    for (let s = 1270; s < 1480; s += 42) BUMPS.push({ kind: 'roller', s0: s, len: 16, h: 1.3, d: 0, w: 22 });
    RINGS.push({ s: 1330, d: 6, h: 3, r: 2.6 }, { s: 1420, d: -6, h: 3, r: 2.6 });
    // the finish straight: one last kicker to fly over the line
    BUMPS.push({ kind: 'kicker', s0: 1590, len: 7, h: 1.8, d: 0, w: 12 });
    RAILS.push({ kind: 'box', a: [1545, -12, 0.45], b: [1575, -12, 0.45] });
    RAILS.push({ kind: 'rail', a: [1545, 12, 0.7], b: [1575, 12, 0.7] });
})();

/** The height a jump adds at `t` m from its ramp's start (along) — its cross shape is apart. */
export function bumpAlong(b: Bump, t: number): number {
    if (t <= 0) return 0;
    switch (b.kind) {
        case 'roller':
            return t >= b.len ? 0 : b.h * 0.5 * (1 - Math.cos((2 * Math.PI * t) / b.len));
        case 'kicker': {
            // a curved ramp up to the lip, then straight down behind it
            if (t >= b.len) return t < b.len + 0.6 ? b.h * (1 - (t - b.len) / 0.6) : 0;
            const u = t / b.len;
            return b.h * u ** 1.7;
        }
        case 'table': {
            const up = b.len, top = up + (b.table ?? 6), down = top + (b.land ?? 12);
            if (t < up) return b.h * (t / up) ** 1.5;
            if (t < top) return b.h;
            if (t < down) return b.h * (1 - smooth((t - top) / (down - top)));
            return 0;
        }
        case 'gap': {
            // the take-off, a cliff down into the ravine, its floor, then the landing hill up to the snow again
            const land = b.land ?? 20, ra = b.len + (b.h + 4) / 10, rb = ra + 14;
            if (t < b.len) return b.h * (t / b.len) ** 1.5;
            if (t < ra) return b.h - (t - b.len) * 10;
            if (t < rb) return -4 - 2 * Math.sin(((t - ra) / 14) * Math.PI);
            if (t < rb + land) { const u = (t - rb) / land; return -4 + 4 * smooth(u) + 2.5 * Math.sin(Math.PI * u) * (1 - u); }
            return 0;
        }
    }
}
/** How much of a jump stands `e` m to its side of its middle (1 on it, 0 past its edge). */
const across = (b: Bump, e: number) => {
    const half = b.w / 2;
    // a gap's ravine runs all the way across
    if (b.kind === 'gap') return 1;
    return 1 - smooth((Math.abs(e) - half + 0.7) / 1.4);
};
const bumpEnd = (b: Bump) => b.s0 + b.len + (b.table ?? 0) + (b.land ?? 0) + 16;
// the jumps by 10 m stretches of s, for the ground's height
const BY = new Map<number, Bump[]>();
for (const b of BUMPS) for (let k = Math.floor(b.s0 / 10); k <= Math.floor(bumpEnd(b) / 10); k++) {
    const l = BY.get(k) ?? []; l.push(b); BY.set(k, l);
}

/** The snow's height at a point of the world (x, z). */
export function groundAt(x: number, z: number): number {
    const s = -z, d = x - mid(s);
    const flat = widthAt(s) / 2;
    let y = baseAt(s) + side(Math.abs(d) - flat, s);
    // the slopes beyond the run rise into the mountain, in soft waves; the run itself is groomed flat
    y += 0.6 * smooth((Math.abs(d) - flat) / 8) * Math.sin(s / 9 + d / 13) * Math.sin(d / 7.3 - s / 23);
    const near = BY.get(Math.floor(s / 10));
    if (near) for (const b of near) {
        const k = across(b, d - b.d);
        if (k > 0) y += bumpAlong(b, s - b.s0) * k;
    }
    return y;
}
/** The snow's height at `s` and world `x`, without the jumps: what a rail stands on. */
export function snowAt(s: number, x: number): number {
    const flat = widthAt(s) / 2;
    return baseAt(s) + side(Math.abs(x - mid(s)) - flat, s);
}

/** The ground's normal at (x, z), from its heights round it. */
export function normalAt(x: number, z: number, out: { x: number; y: number; z: number } = { x: 0, y: 1, z: 0 }) {
    const e = 0.25;
    const hx = groundAt(x + e, z) - groundAt(x - e, z), hz = groundAt(x, z + e) - groundAt(x, z - e);
    const nx = -hx / (2 * e), nz = -hz / (2 * e), l = Math.hypot(nx, 1, nz);
    out.x = nx / l; out.y = 1 / l; out.z = nz / l;
    return out;
}

/** A point of the world from (s, d, height over the snow). */
export function worldOf(s: number, d: number, h: number): [number, number, number] {
    const x = mid(s) + d;
    return [x, snowAt(s, x) + h, -s];
}
/** A rail's two ends in the world. */
export function railEnds(r: Rail): { a: [number, number, number]; b: [number, number, number] } {
    return { a: worldOf(r.a[0], r.a[1], r.a[2]), b: worldOf(r.b[0], r.b[1], r.b[2]) };
}

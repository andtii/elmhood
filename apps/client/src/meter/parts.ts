// What the graphics card's time goes to, on any browser: draws the town many times over without
// showing it, waits for the card to finish, and does it again with one part left out. No timer
// query (Safari has none), and no display to wait for: what is saved shows below 16.7 ms a frame
// too. For the performance overlay's test (Meter.tsx) and `pnpm perf --gpu`.
import { ahead } from '../world/shadersAhead.ts';
import { MeshBasicMaterial, WebGLRenderTarget, type Camera, type Object3D, type Scene, type WebGLRenderer } from 'three';
import { labelOf, pieceOf } from './labels.ts';
import { ground } from '../sky/worldShading.ts';

export type Stage = { gl: WebGLRenderer; scene: Scene; camera: Camera };
/** A part of the picture: leaves it out, and gives back what puts it in again. */
export type Part = {
    name: string; off(s: Stage): () => void;
    /** `off` doesn't leave it out but draws it another way, on trial (pairs.ts) */ pair?: boolean;
    /** looks at it in each round: 1 unless it says */ times?: number;
};
export type Price = {
    name: string; /** ms a frame less without it: the middle of the rounds */ saved: number;
    /** between these lie the middle half of the rounds */ low: number; high: number;
    /** a way on trial: what the picture costs less with it */ pair?: boolean;
};
export type Prices = {
    /** ms a frame, its shadow map not drawn: the card's own time, or the clock's where the browser doesn't tell */
    frame: number; /** by the clock */ wall: number; /** ms the page itself took of that */ js: number; /** ms more when the shadow map is drawn too */ shadows: number; parts: Price[];
};

/** The groups things are priced in, by their label (labels.ts); the first that fits. */
const GROUPS: [string, RegExp][] = [
    ['handgjort', /^hand-made/],
    ['träd', /^tile: trees/],
    ['trädgårdar', /^tile: (garden|hedges)/],
    ['räls', /^tile: (rails|ballast|sleepers|masts|catenary|cantilevers)/],
    ['terräng', /^tile: terrain/],
    ['gator', /^tile: (ground|road|island)/],
    ['hus', /^tile: buildings/],
    ['fjärran', /^(far|mid): /],
    ['gatans saker', /^(tile: |props|shops|bus-stops|routine|bicycles|event-billboard)/],
    ['fordon', /^(traffic|buses|trains)/],
    ['folk', /^(townsfolk|commuters|remote-players|pets|\(nested SkinnedMesh)/],
    ['himmel', /^(sky|stars|constellations|rain|snow)$/],
    ['ballonger', /^balloon/],
];
export const groupOf = (label: string) => GROUPS.find(([, re]) => re.test(label))?.[0] ?? 'annat';

/** Leaves out what `want` says, by label (or by the thing itself). */
function without(want: (label: string, o: Object3D) => boolean): (s: Stage) => () => void {
    return ({ scene }) => {
        const hidden: Object3D[] = [];
        scene.traverse((o) => {
            const m = o as { isMesh?: boolean; isPoints?: boolean; isLine?: boolean; isSprite?: boolean };
            if ((m.isMesh || m.isPoints || m.isLine || m.isSprite) && o.layers.isEnabled(0) && want(labelOf(o), o)) { o.layers.disable(0); hidden.push(o); }
        });
        return () => { for (const o of hidden) o.layers.enable(0); };
    };
}

let plain: MeshBasicMaterial | null = null;

export const PARTS: Part[] = [
    { name: 'tre av fyra bildpunkter', off: ({ gl }) => { const was = gl.getPixelRatio(); gl.setPixelRatio(was / 2); return () => gl.setPixelRatio(was); } },
    // (what the triangles cost before a pixel is coloured: the rest is the pixels')
    { name: 'alla bildpunkter utom en', off: ({ gl }) => { gl.setScissorTest(true); gl.setScissor(0, 0, 1, 1); return () => { gl.setScissorTest(false); }; } },
    { name: 'ljus och ytor (allt i en färg)', off: ({ scene }) => { scene.overrideMaterial = plain ??= new MeshBasicMaterial({ color: '#808080' }); return () => { scene.overrideMaterial = null; }; } },
    { name: 'frost, snö och väta', off: () => { const { x, y, z } = ground; ground.set(0, 0, 0); return () => { ground.set(x, y, z); }; } },
    ...[...GROUPS.map(([name]) => name), 'annat'].map((name) => ({ name, off: without((l) => groupOf(l) === name) })),
];
/** Everything with exactly this label. */
export const labelled = (label: string): Part => ({ name: label, off: without((l) => l === label) });

/** One piece of hand-made content (labels.ts `pieceOf`). */
export const piece = (name: string): Part => ({ name, off: without((l, o) => l === 'hand-made' && pieceOf(o) === name) });

let tiny: WebGLRenderTarget | null = null;
const px = new Uint8Array(4);

/** ms a picture: the card's own where the browser tells (else NaN), by the clock, and the page's part of that. */
export type Cost = { card: number; wall: number; js: number };
/** What counts: the card's own time, or else the clock's. */
const ms = (c: Cost) => (Number.isNaN(c.card) ? c.wall : c.card);

/** Draws the picture `n` times and waits until the card is done. */
export async function cost({ gl, scene, camera }: Stage, n: number, shadows: boolean): Promise<Cost> {
    const g = gl.getContext() as WebGL2RenderingContext, auto = gl.shadowMap.autoUpdate;
    const ext = g.getExtension('EXT_disjoint_timer_query_webgl2') as { TIME_ELAPSED_EXT: number } | null;
    tiny ??= new WebGLRenderTarget(1, 1, { depthBuffer: false });
    const wait = () => g.readPixels(0, 0, 1, 1, g.RGBA, g.UNSIGNED_BYTE, px);
    const query = ext && g.createQuery();
    gl.shadowMap.autoUpdate = false;
    wait();
    if (query) g.beginQuery(ext.TIME_ELAPSED_EXT, query);
    const t0 = performance.now();
    for (let i = 0; i < n; i++) {
        gl.shadowMap.needsUpdate = shadows;
        gl.render(scene, camera);
        // somewhere else for a moment: else the card sees that the next picture covers this one, and skips it
        gl.setRenderTarget(tiny); gl.clear(); gl.setRenderTarget(null);
    }
    const t1 = performance.now();
    if (query) g.endQuery(ext.TIME_ELAPSED_EXT);
    wait();
    const t2 = performance.now();
    gl.shadowMap.autoUpdate = auto;
    let card = NaN;
    if (query) {
        for (let k = 0; k < 100 && !g.getQueryParameter(query, g.QUERY_RESULT_AVAILABLE); k++) await new Promise((r) => setTimeout(r, 1));
        if (g.getQueryParameter(query, g.QUERY_RESULT_AVAILABLE)) card = g.getQueryParameter(query, g.QUERY_RESULT) / 1e6 / n;
        g.deleteQuery(query);
    }
    return { card, wall: (t2 - t0) / n, js: (t1 - t0) / n };
}

/** The middle one (of an even number: the two in the middle, shared). */
export function median(v: readonly number[]): number {
    const s = [...v].sort((a, b) => a - b), k = s.length >> 1;
    return !s.length ? NaN : s.length % 2 ? s[k]! : (s[k - 1]! + s[k]!) / 2;
}

/** What the middle half of them lies between. */
export function middleHalf(v: readonly number[]): [number, number] {
    const s = [...v].sort((a, b) => a - b), k = Math.floor(s.length / 4);
    return s.length ? [s[k]!, s[s.length - 1 - k]!] : [NaN, NaN];
}

/** The next frame's turn: the game goes on in between. */
const breath = () => new Promise<void>((r) => { requestAnimationFrame(() => setTimeout(r, 0)); });

/** ms */
const BLOCK = 130;

/** How many pictures of `ms` each make a block long enough to time, and short enough to wait for. */
export const blockOf = (ms: number, block = BLOCK) => Math.max(3, Math.min(40, Math.round(block / Math.max(0.5, ms))));

/** Prices every part, each `rounds` times beside the whole picture (with, without, with: the card's
 *  speed drifts; every other round backwards, for the same reason), in blocks of about `block` ms.
 *  `step` hears which part it is at, and how far it has come (0..1); it ends the
 *  whole thing by throwing. */
export async function price(s: Stage, parts: readonly Part[], { rounds = 3, block = BLOCK, step = (_: string, __: number) => {} } = {}): Promise<Prices> {
    const was = ahead.on;
    ahead.on = false;   // (a part's own material is drawn with at once)
    try { return await priced(s, parts, rounds, block, step); } finally { ahead.on = was; }
}

async function priced(s: Stage, parts: readonly Part[], rounds: number, block: number, step: (what: string, share: number) => void): Promise<Prices> {
    const whole: number[] = [], wall: number[] = [], js: number[] = [], shadow: number[] = [], saved = parts.map(() => [] as number[]);
    // the card runs slowly until it has had something to do for a while
    let n = 4;
    for (const t0 = performance.now(); performance.now() - t0 < 1500;) { n = blockOf((await cost(s, n, true)).wall, block); await breath(); }
    for (let r = 0; r < rounds; r++) {
        await breath();
        step('skuggkartan', r / rounds);
        const a = await cost(s, n, false), b = await cost(s, n, true), c = await cost(s, n, false);
        shadow.push(ms(b) - (ms(a) + ms(c)) / 2);
        const turn = [...parts.entries()].flatMap((e) => Array.from({ length: e[1].times ?? 1 }, () => e));
        if (r % 2) turn.reverse();
        for (const [k, [i, p]] of turn.entries()) {
            await breath();
            step(p.name, (r + (k + 1) / (turn.length + 1)) / rounds);
            const before = await cost(s, n, false), back = p.off(s);
            let off: Cost;
            // (once first: what it takes to change is not what it costs)
            try { gone(s); off = await cost(s, n, false); } finally { back(); }
            gone(s);
            const after = await cost(s, n, false);
            saved[i]!.push((ms(before) + ms(after)) / 2 - ms(off));
            for (const c of [before, after]) { whole.push(ms(c)); wall.push(c.wall); js.push(c.js); }
        }
    }
    return { frame: median(whole), wall: median(wall), js: median(js), shadows: median(shadow), parts: parts.map((p, i) => { const [low, high] = middleHalf(saved[i]!); return { name: p.name, ...(p.pair ? { pair: true } : {}), saved: median(saved[i]!), low, high }; }) };
}

/** One picture that isn't timed. */
const gone = ({ gl, scene, camera }: Stage) => { gl.render(scene, camera); };

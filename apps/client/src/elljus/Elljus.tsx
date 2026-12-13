// The lit tracks in the world (track.ts): a wooden lamp post every 40 m that lights the track at
// night, a sign at the start, and from +2 °C down a groomed ski track with its two classic tracks
// laid along the path. Made in pieces of about 100 m, each once the ground under it has loaded,
// near the player only, and drawn merged: one mesh of posts and one of snow, so two draw calls
// (and one shadow) however many pieces are near; the posts are solid (one trimesh). The lamps are
// in the lamp map (sky/lamps.ts). Mounted inside <Physics> (it adds a collider).
import { component } from 'sigx';
import { CanvasTexture, Color, DoubleSide, Group, Mesh, MeshStandardMaterial, PlaneGeometry, SRGBColorSpace } from 'three';
import { MeshBuilder, type V3 } from '@elmhood/town-kit';
import { useRapier } from '@sigx/three-rapier';
import { useTimedFrame } from '../meter/timing.ts';
import { addLamps, removeLamps, type Lamp } from '../sky/lamps.ts';
import { heightAt } from '../world/terrain.ts';
import { me } from '../state.ts';
import { elljus } from './state.ts';
import { every, TRACKS, type Track } from './track.ts';
import { trackSounds } from './sound.ts';

/** Lamp posts this far apart (m), this far to the side of the track's middle, this tall. */
const LAMP_STEP = 40, LAMP_SIDE = 1.9, POST = 5.2;
/** A piece of track is drawn within this (m) of the player, let go beyond DROP. */
const NEAR = 420, DROP = 520, PIECE = 100;
/** The groomed strip: half its width, and where the classic tracks run (from the middle, m). */
/** The groomed snow lies this far (m) over the ground; skis stand on it (kuller/animate.ts SKI_STAND). */
const SNOW_UP = 0.06;
const HALF = 1.35, TRACK_AT = 0.5, GROOVE = 0.11, GROOVE_W = 0.035;

const WOOD = new Color('#6b4a2f'), ARM = new Color('#4a3a2c'), HEAD = new Color('#2b2b30'), LIGHT = new Color('#fff4d6');
const SNOW = new Color('#f1f5fa'), GROOVE_C = new Color('#c4d2e3'), EDGE = new Color('#dfe7f0');

/** What a MeshBuilder holds: a piece keeps its own, and the near ones are drawn as one. */
type Built = Pick<MeshBuilder, 'pos' | 'col' | 'fa' | 'fb'>;
type Piece = { track: Track; from: number; to: number; x: number; z: number; post?: Built; snow?: Built };

const keep = (m: MeshBuilder): Built => ({ pos: m.pos, col: m.col, fa: m.fa, fb: m.fb });
/** One builder of every piece's (in the pieces' order, so the same pieces give the same mesh). */
function joined(parts: Built[]): MeshBuilder {
    const m = new MeshBuilder();
    for (const b of parts) {
        for (const [to, from] of [[m.pos, b.pos], [m.col, b.col], [m.fa, b.fa], [m.fb, b.fb]] as const) for (let i = 0; i < from.length; i++) to.push(from[i]!);
    }
    return m;
}

/** The pieces of every track, each with its middle (to tell how near it is). */
function pieces(): Piece[] {
    const out: Piece[] = [];
    for (const t of TRACKS) for (let from = 0; from < t.len; from += PIECE) {
        const mid = every(t, 1e9, Math.min(from + PIECE / 2, t.len - 1))[0];
        out.push({ track: t, from, to: Math.min(from + PIECE, t.len), x: mid.x, z: mid.z });
    }
    return out;
}

/** The lamps of every track: at the top of each post, over the track. */
export function trackLamps(t: Track, y: (x: number, z: number) => number | null): Lamp[] {
    const out: Lamp[] = [];
    for (const p of every(t, LAMP_STEP)) {
        const g = y(p.x, p.z);
        if (g != null) out.push({ x: p.x - p.uz * (LAMP_SIDE - 0.7), y: g + POST - 0.2, z: p.z + p.ux * (LAMP_SIDE - 0.7), r: 15, k: 0.75 });
    }
    return out;
}

function box(m: MeshBuilder, x: number, z: number, y0: number, y1: number, hx: number, hz: number, ux: number, uz: number, c: Color) {
    // a box standing at (x, z), its x half-width along (ux, uz), its z half-width across
    const P = (a: number, b: number, y: number): V3 => [x + ux * a - uz * b, y, z + uz * a + ux * b];
    const q = (a: V3, b: V3, cc: V3, d: V3, n: V3) => m.quad(a, b, cc, d, c, n);
    q(P(-hx, -hz, y1), P(-hx, hz, y1), P(hx, hz, y1), P(hx, -hz, y1), [0, 1, 0]);
    q(P(-hx, -hz, y0), P(hx, -hz, y0), P(hx, -hz, y1), P(-hx, -hz, y1), [uz, 0, -ux]);
    q(P(hx, hz, y0), P(-hx, hz, y0), P(-hx, hz, y1), P(hx, hz, y1), [-uz, 0, ux]);
    q(P(hx, -hz, y0), P(hx, hz, y0), P(hx, hz, y1), P(hx, -hz, y1), [ux, 0, uz]);
    q(P(-hx, hz, y0), P(-hx, -hz, y0), P(-hx, -hz, y1), P(-hx, hz, y1), [-ux, 0, -uz]);
}

/** A piece's lamp posts, or null while the ground under it isn't there. */
function buildPosts(p: Piece): Built | null {
    const m = new MeshBuilder();
    for (const s of every(p.track, LAMP_STEP)) {
        if (s.along < p.from || s.along >= p.to) continue;
        const x = s.x - s.uz * LAMP_SIDE, z = s.z + s.ux * LAMP_SIDE, g = heightAt(x, z);
        if (g == null) return null;
        // a wooden pole, an arm out over the track, the lamp head under its end
        box(m, x, z, g - 0.3, g + POST, 0.08, 0.08, s.ux, s.uz, WOOD);
        const ax = x + s.uz * 0.35, az = z - s.ux * 0.35;
        box(m, ax + s.uz * 0.0, az, g + POST - 0.12, g + POST - 0.04, 0.03, 0.42, s.ux, s.uz, ARM);
        const hx = x + s.uz * 0.72, hz = z - s.ux * 0.72;
        box(m, hx, hz, g + POST - 0.24, g + POST - 0.08, 0.13, 0.17, s.ux, s.uz, HEAD);
        box(m, hx, hz, g + POST - 0.27, g + POST - 0.24, 0.1, 0.13, s.ux, s.uz, LIGHT);
    }
    return keep(m);
}

/** A piece's groomed strip with its classic tracks, or null while the ground isn't there. */
function buildSnow(p: Piece): Built | null {
    const pts = every(p.track, 2.5, p.from).filter((s) => s.along <= p.to + 2.5);
    if (pts.length < 2) return keep(new MeshBuilder());
    const m = new MeshBuilder();
    // across the strip: (from, to, colour), metres from the middle
    const bands: [number, number, Color][] = [
        [-HALF, -HALF + 0.12, EDGE], [-HALF + 0.12, TRACK_AT - GROOVE - GROOVE_W, SNOW],
        [TRACK_AT - GROOVE - GROOVE_W, TRACK_AT - GROOVE + GROOVE_W, GROOVE_C], [TRACK_AT - GROOVE + GROOVE_W, TRACK_AT + GROOVE - GROOVE_W, SNOW],
        [TRACK_AT + GROOVE - GROOVE_W, TRACK_AT + GROOVE + GROOVE_W, GROOVE_C], [TRACK_AT + GROOVE + GROOVE_W, HALF - 0.12, SNOW], [HALF - 0.12, HALF, EDGE],
    ];
    const ys: number[][] = [];
    for (const s of pts) {
        const row: number[] = [];
        for (const v of [-HALF, 0, HALF]) {
            const g = heightAt(s.x - s.uz * v, s.z + s.ux * v);
            if (g == null) return null;
            row.push(g);
        }
        ys.push(row);
    }
    const at = (i: number, v: number): V3 => {
        const s = pts[i], r = ys[i], y = v < 0 ? r[1] + (r[1] - r[0]) * (v / HALF) : r[1] + (r[2] - r[1]) * (v / HALF);
        return [s.x - s.uz * v, Math.max(y, r[1]) + SNOW_UP, s.z + s.ux * v];
    };
    for (let i = 0; i + 1 < pts.length; i++) for (const [a, b, c] of bands) m.quad(at(i, a), at(i + 1, a), at(i + 1, b), at(i, b), c, [0, 1, 0]);
    return keep(m);
}

/** The sign at the start: the track's name and length on a board on two posts. */
function startSign(t: Track): Group | null {
    const s = every(t, 1e9, 6)[0], x = s.x + s.uz * 2.6, z = s.z - s.ux * 2.6, g = heightAt(x, z);
    if (g == null) return null;
    const c = document.createElement('canvas');
    c.width = 512; c.height = 256;
    const d = c.getContext('2d')!;
    d.fillStyle = '#1f5a34'; d.fillRect(0, 0, 512, 256);
    d.strokeStyle = '#f2f2ea'; d.lineWidth = 10; d.strokeRect(12, 12, 488, 232);
    d.fillStyle = '#f2f2ea'; d.textAlign = 'center';
    d.font = '700 58px system-ui, sans-serif'; d.fillText(t.name, 256, 104, 470);
    d.font = '600 44px system-ui, sans-serif'; d.fillText(`Elljusspår ${(t.len / 1000).toFixed(1).replace('.', ',')} km`, 256, 178, 470);
    const tex = new CanvasTexture(c);
    tex.colorSpace = SRGBColorSpace;
    const group = new Group();
    const board = new Mesh(new PlaneGeometry(1.6, 0.8), new MeshStandardMaterial({ map: tex, roughness: 0.8, side: DoubleSide }));
    board.position.set(0, 1.75, 0);
    group.add(board);
    const m = new MeshBuilder();
    for (const u of [-0.7, 0.7]) box(m, u, 0, -0.3, 2.2, 0.05, 0.05, 1, 0, WOOD);
    group.add(new Mesh(m.geometry(), new MeshStandardMaterial({ vertexColors: true, roughness: 0.9 })));
    group.position.set(x, g, z);
    group.rotation.y = Math.atan2(-s.ux, -s.uz) + Math.PI / 2;
    return group;
}

export const Elljus = component((ctx) => {
    const root = new Group();
    root.name = 'elljus';
    const postMat = new MeshStandardMaterial({ vertexColors: true, roughness: 0.85 });
    const snowMat = new MeshStandardMaterial({ vertexColors: true, roughness: 0.95, polygonOffset: true, polygonOffsetFactor: 0, polygonOffsetUnits: -2 });
    snowMat.defines = { NO_WEATHER: '' };
    const all = pieces();
    const rapier = useRapier();
    // the near pieces, drawn as one mesh each of posts and snow; the posts' collider
    const posts = new Mesh(new MeshBuilder().geometry(), postMat), snow = new Mesh(new MeshBuilder().geometry(), snowMat);
    posts.castShadow = true; snow.receiveShadow = true; snow.visible = false;
    root.add(posts, snow);
    let collider = -1, postsKey = '', solidKey = '', snowKey = '';
    const dropCollider = () => {
        const world = rapier.world;
        if (collider >= 0 && world) { const c = world.getCollider(collider); if (c) world.removeCollider(c, false); }
        collider = -1;
    };
    /** Draws the near pieces anew when which of them are made has changed. */
    const merge = () => {
        const withPosts = all.filter((p) => p.post), withSnow = all.filter((p) => p.snow);
        const pk = withPosts.map((p) => `${p.track.id}:${p.from}`).join(','), sk = withSnow.map((p) => `${p.track.id}:${p.from}`).join(',');
        // the collider is its own step: made again only once Rapier's world is there, so posts made
        // before it was aren't left without one
        const R = rapier.rapier, world = rapier.world, solid = pk !== solidKey && !!R && !!world;
        if (pk === postsKey && !solid) { /* nothing changed */ } else {
            const m = joined(withPosts.map((p) => p.post!));
            if (solid) {
                dropCollider();
                const col = m.pos.length ? m.trimesh() : null;
                if (col) collider = world!.createCollider(R!.ColliderDesc.trimesh(col.vertices, col.indices)).handle;
                solidKey = pk;
            }
            if (pk !== postsKey) { posts.geometry.dispose(); posts.geometry = m.geometry(); postsKey = pk; }
        }
        if (sk !== snowKey) {
            snowKey = sk;
            snow.geometry.dispose(); snow.geometry = joined(withSnow.map((p) => p.snow!)).geometry();
        }
    };
    let signs: (Group | null)[] = TRACKS.map(() => null);
    let lookIn = 0, lampsIn = 0;
    const lampsOf = new Set<string>();

    useTimedFrame('elljus', (_s, dt) => {
        trackSounds(dt);
        lookIn -= dt;
        if (lookIn > 0) return;
        lookIn = 0.5;
        const px = me.position.x, pz = me.position.z;
        for (const p of all) {
            const d = Math.hypot(p.x - px, p.z - pz);
            if (d > DROP) { p.post = p.snow = undefined; continue; }
            if (d > NEAR) continue;
            p.post ??= buildPosts(p) ?? undefined;
            if (elljus.winter) p.snow ??= buildSnow(p) ?? undefined;
        }
        merge();
        snow.visible = elljus.winter && snow.geometry.index != null && snow.geometry.index.count > 0;
        // the lamps and the sign of a track once its ground is there (the lamp map is drawn near the player only)
        lampsIn -= 0.5;
        if (lampsIn <= 0) {
            lampsIn = 3;
            TRACKS.forEach((t, i) => {
                const near = all.some((p) => p.track === t && Math.hypot(p.x - px, p.z - pz) < NEAR);
                if (!near) return;
                if (!lampsOf.has(t.id)) {
                    const lamps = trackLamps(t, heightAt);
                    if (lamps.length >= t.len / LAMP_STEP - 1) { addLamps(`elljus-${t.id}`, lamps); lampsOf.add(t.id); }
                    else if (lamps.length) addLamps(`elljus-${t.id}`, lamps);
                }
                if (!signs[i]) { signs[i] = startSign(t); if (signs[i]) root.add(signs[i]!); }
            });
        }
    });

    ctx.onUnmounted(() => {
        for (const t of TRACKS) removeLamps(`elljus-${t.id}`);
        dropCollider();
        posts.geometry.dispose(); snow.geometry.dispose();
        for (const s of signs) s?.traverse((o) => { if (o instanceof Mesh) { o.geometry.dispose(); (o.material as MeshStandardMaterial).map?.dispose(); (o.material as MeshStandardMaterial).dispose(); } });
        signs = [];
        postMat.dispose(); snowMat.dispose();
    });
    return () => <primitive object={root} />;
});

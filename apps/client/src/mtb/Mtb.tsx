// The MTB trails in the world (trails.ts): the ridden dirt down the hill (dirt.ts: its look, packed snow in winter),
// a bank round every hairpin, the kickers, a marker post in the trail's colour every 25 m, and a sign at the foot of
// each. All of it is there all year: one rides beside the pulkor. Made once the ground
// under a trail has loaded, near the player only: one mesh of dirt (its banks and kickers solid), one of posts (solid), and a
// sign each. The bicycles to ride stand at the lift's foot (paradis/Linbana.tsx).
import { component } from 'sigx';
import { BufferGeometry, Color, Group, Mesh, MeshStandardMaterial, SRGBColorSpace } from 'three';
import { MeshBuilder, standingBox } from '@elmhood/town-kit';
import { useRapier } from '@sigx/three-rapier';
import { solidMesh } from '../physics/solidMesh.ts';
import { useTimedFrame } from '../meter/timing.ts';
import { genTileAt, heightAt } from '../world/terrain.ts';
import { groundColourAt } from '../world/light/tileColour.ts';
import { alongLine } from '../world/alongLine.ts';
import { dropPostSign, postSign } from '../world/postSign.ts';
import { dropCollider } from '../physics/dropCollider.ts';
import { me } from '../state.ts';
import { sledding } from '../sledding/state.ts';
import { Laid, ledMaterial, RIMLESS, type LaidPoint } from './dirt.ts';
import { BANK, bankAt, BENDS, JUMP_BACK, JUMPS, MTB_TRAILS, type Bend, type Jump, type MtbTrail } from './trails.ts';

/** Drawn within this (m) of a trail's foot, let go beyond DROP. */
const NEAR = 450, DROP = 550;
/** A marker post this often (m), this far beside the trail's middle. */
const MARK = 25, SIDE = 1.4;
/** The dirt lies this far (m) over the ground, and crumbles out this far past the trail's half width. */
const UP = 0.045, EDGE = 0.5;

const WOOD = new Color('#6b4a2f');

const paint = new Color();
/** What the ground is painted at (x, z), linear: the grass that grows in over a trail is the hill's own. */
function grassOf(x: number, z: number): [number, number, number] {
    const t = genTileAt(x, z), c = t ? groundColourAt(t, x, z) : [111, 143, 78] as const;
    paint.setRGB(c[0] / 255, c[1] / 255, c[2] / 255, SRGBColorSpace);
    return [paint.r, paint.g, paint.b];
}

/** Points along a trail every `step` m with the way it runs there. */
const walk = (t: MtbTrail, step: number, from = 0) => alongLine(t.pts.flat(), step, from);

/** The ground at (x, z) and `up` over it, as a point of the trail; null while the ground isn't there. */
function laidAt(x: number, z: number, up: number, across: number, along: number, rim: number, grown = 0): LaidPoint | null {
    const g = heightAt(x, z);
    return g == null ? null : [x, g + up, z, across, along, rim, grown];
}
/** All of them, or null when the ground under one isn't there. */
const all = <T,>(row: (T | null)[]): T[] | null => (row.every((p) => p != null) ? row as T[] : null);

/** A trail's dirt, or false while the ground under it isn't there: a shallow dish, its edges a little up. */
function layTrail(into: Laid, t: MtbTrail): boolean {
    const w = t.half + EDGE;
    const line = walk(t, 1), end = line.at(-1)?.along ?? 0;   // (it wears out into the grass at both ends)
    const rows = line.map((s) => all([-w, -t.half * 0.55, 0, t.half * 0.55, w].map((v) => laidAt(s.x - s.uz * v, s.z + s.ux * v, UP + (Math.abs(v) === w ? 0.03 : 0), v, s.along, Math.min(w - Math.abs(v), 0.4 * s.along, 0.4 * (end - s.along))))));
    const got = all(rows);
    if (got) into.rows(got);
    return !!got;
}

/** A banked bend: the round, and the bank rising on its outer side (into `solid` too). */
function layBend(into: Laid, solid: Laid, b: Bend): boolean {
    const from = Math.atan2(b.oz, b.ox), at = (d: number, a: number, up: number, rim: number, grown = 0) => laidAt(b.x + Math.cos(from + a) * d, b.z + Math.sin(from + a) * d, up, d, a * BANK.IN, rim, grown);
    const round = all(Array.from({ length: 25 }, (_, i) => { const a = (i / 24) * Math.PI * 2; return all([0, 1, BANK.IN, BANK.IN + EDGE].map((d) => at(d, a, UP + 0.01, BANK.IN + EDGE - d))); }));
    const steps = [0, 0.4, 0.8, 1.2, 1.6, 2, 2.4, 2.9, 3.5, 4.2, 5.2].map((d) => BANK.IN + d);
    const bank = all(Array.from({ length: 29 }, (_, i) => {
        const a = -BANK.ROUND + (i / 28) * BANK.ROUND * 2;
        return all(steps.map((d) => { const h = bankAt(d, a); return at(d, a, h > 0.02 ? UP + h : d > BANK.CREST ? -0.15 : UP, h * 6, d > BANK.CREST ? 1 : 0); }));
    }));
    if (!round || !bank) return false;
    into.rows(round); into.rows(bank);
    solid.rows(bank);
    return true;
}

/** A trail's marker posts (a wooden post with its colour at the top), or false without ground. */
function buildPosts(m: MeshBuilder, t: MtbTrail): boolean {
    const top = new Color(t.colour);
    for (const [i, s] of walk(t, MARK, 8).entries()) {
        const side = i % 2 ? SIDE + t.half : -SIDE - t.half, x = s.x - s.uz * side, z = s.z + s.ux * side, g = heightAt(x, z);
        if (g == null) return false;
        standingBox(m, x, z, g - 0.3, g + 0.85, 0.06, 0.06, 1, 0, WOOD);
        standingBox(m, x, z, g + 0.85, g + 1.1, 0.065, 0.065, 1, 0, top);
    }
    return true;
}

/** The sign at a trail's foot: its name, colour and length on a board on two posts. */
function footSign(t: MtbTrail, posts: MeshStandardMaterial): Group | null {
    const end = walk(t, 1e9, Math.max(0, t.len - 6))[0];
    if (!end) return null;
    const x = end.x + end.uz * 2.4, z = end.z - end.ux * 2.4, g = heightAt(x, z);
    if (g == null) return null;
    const group = postSign({ w: 1.4, y: 1.6, at: 0.62, top: 2 }, posts, (d) => {
        d.fillStyle = '#f4efe2'; d.fillRect(0, 0, 512, 256);
        d.fillStyle = t.colour; d.fillRect(0, 0, 512, 70);
        d.fillStyle = '#ffffff'; d.textAlign = 'center';
        d.font = '800 50px system-ui, sans-serif'; d.fillText('MTB', 256, 54);
        d.fillStyle = '#2a2a2a';
        d.font = '700 54px system-ui, sans-serif'; d.fillText(t.name, 256, 142, 470);
        d.font = '600 40px system-ui, sans-serif'; d.fillText(`Paradisbacken · ${Math.round(t.len / 10) * 10} m`, 256, 214, 480);
    });
    group.position.set(x, g, z);
    // facing back up the trail, towards whoever comes down it (and whoever stands at its foot)
    group.rotation.y = Math.atan2(end.ux, end.uz);
    return group;
}

/** A kicker of dirt (into `into` and, solid, `solid`), laid on the ground as it is: its top sampled along
 *  and across, so it follows the hill both down the trail and across it, curving up to its lip (a
 *  transition, not a flat wedge) and sloping down behind it, its grown-over sides out into the ground. */
function layJump(into: Laid, solid: Laid, j: Jump): boolean {
    const hw = j.w / 2, FACE = 10, BACK = 6, ACROSS = 4, SINK = 0.4, SPREAD = 1.1;
    const at = (al: number, ac: number, up: number, grown = 0) => laidAt(j.x + j.ux * al - j.uz * ac, j.z + j.uz * al + j.ux * ac, up, ac, al, RIMLESS, grown);
    // the face's height over the ground: from flush at its foot up to `h` at the lip, steepest at the lip
    const rise = (t: number) => j.h * t * t * (1.6 - 0.6 * t) + (t === 0 ? -0.04 : 0.02);
    const line = [
        ...Array.from({ length: FACE + 1 }, (_, i) => ({ al: (i / FACE) * j.len, up: rise(i / FACE) })),
        ...Array.from({ length: BACK }, (_, i) => { const t = (i + 1) / BACK; return { al: j.len + t * JUMP_BACK, up: t === 1 ? -0.04 : rise(1) * (1 - t) }; }),
    ];
    const top = all(line.map(({ al, up }) => all(Array.from({ length: ACROSS + 1 }, (_, c) => at(al, -hw + (c / ACROSS) * j.w, up)))));
    // (what one sees slopes out; what is solid goes straight down, so nobody riding past beside it is lifted)
    const side = (s: number, spread: number) => all(line.map(({ al, up }) => all([at(al, s * hw, up, 0.15), at(al, s * (hw + spread * Math.max(0, up) * 0.45), up * 0.6, 0.8), at(al, s * (hw + spread * Math.max(0, up)), -SINK * Math.min(1, Math.max(0.2, up * 3)), 1)])));
    for (const [to, spread] of [[into, SPREAD], [solid, 0]] as const) {
        const l = side(-1, spread), r = side(1, spread);
        if (!top || !l || !r) return false;
        for (const rows of [top, l, r]) to.rows(rows);
    }
    return true;
}

export const Mtb = component((ctx) => {
    const root = new Group();
    root.name = 'mtb';
    const postMat = new MeshStandardMaterial({ vertexColors: true, roughness: 0.85 });
    const { material: dirtMat, snow } = ledMaterial();
    const dirt = new Mesh(new BufferGeometry(), dirtMat), posts = new Mesh(new MeshBuilder().geometry(), postMat);
    dirt.receiveShadow = dirt.castShadow = true; posts.castShadow = true;
    root.add(dirt, posts);
    const rapier = useRapier();
    let colliders: number[] = [], built = false, lookIn = 0;
    let signs: Group[] = [];
    const foot = MTB_TRAILS.map((t) => t.pts.at(-1)!);

    const drop = () => {
        for (const h of colliders) dropCollider(rapier.world, h);
        colliders = [];
        dirt.geometry.dispose(); dirt.geometry = new BufferGeometry();
        posts.geometry.dispose(); posts.geometry = new MeshBuilder().geometry();
        for (const s of signs) dropPostSign(s);
        signs = [];
        built = false;
    };

    useTimedFrame('mtb', (_s, dt) => {
        lookIn -= dt;
        if (lookIn > 0) return;
        lookIn = 0.5;
        const px = me.position.x, pz = me.position.z;
        const d = Math.min(...foot.map(([x, z]) => Math.hypot(x - px, z - pz)));
        if (d > DROP) { if (built) drop(); return; }
        snow.value = sledding.snow ? 1 : 0;
        if (built || d > NEAR) return;
        const R = rapier.rapier, world = rapier.world;
        if (!R || !world) return;
        const laid = new Laid(), solid = new Laid(), pm = new MeshBuilder();
        if (!MTB_TRAILS.every((t) => layTrail(laid, t) && buildPosts(pm, t))) return;
        if (!BENDS.every((b) => layBend(laid, solid, b)) || !JUMPS.every((j) => layJump(laid, solid, j))) return;
        const made = MTB_TRAILS.map((t) => footSign(t, postMat));
        if (made.some((s) => !s)) { for (const s of made) if (s) dropPostSign(s); return; }
        for (const b of [pm, solid]) {
            const col = b.trimesh();
            if (col) colliders.push(solidMesh(world, R, col));
        }
        dirt.geometry.dispose(); dirt.geometry = laid.geometry(grassOf);
        posts.geometry.dispose(); posts.geometry = pm.geometry();
        signs = made as Group[];
        for (const s of signs) root.add(s);
        built = true;
    });

    ctx.onUnmounted(() => { drop(); dirt.geometry.dispose(); posts.geometry.dispose(); postMat.dispose(); dirtMat.dispose(); });
    return () => <primitive object={root} />;
});

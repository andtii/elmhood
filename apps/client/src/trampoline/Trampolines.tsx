// The trampolines' mats: black discs in the frames their gardens draw, all in one draw call, and for each one somebody
// is on a mat of its own that gives under their feet and quivers after. The others' feet are taken from their figures.
import { component } from 'sigx';
import { Color, DynamicDrawUsage, Group, InstancedMesh, Matrix4, Mesh, type BufferAttribute } from 'three';
import { useTimedFrame } from '../meter/timing.ts';
import { avatarGroups } from '../net/RemotePlayers.tsx';
import { remotes } from '../net/net.ts';
import { me } from '../state.ts';
import { Geo } from '../world/nature/geo.ts';
import { propMaterial } from '../world/nature/materials.ts';
import { MAT_R, allMats, matNear, mats, type Mat } from './mats.ts';
import { matSound, upSound } from './sound.ts';
import { isBounce } from './tricks.ts';

/** Mats are drawn this near (m), picked again each time one has gone so far; the others' feet move them within `FEET`. */
const FAR = 200, STEP = 25, FEET = 60;
/** How many mats give at once, and how many there is room for. */
const LIVE = 6, MOST = 128;
/** How far under the padding's edge a mat hangs (m). */
const UNDER = 0.03;
const SEGS = 16, RINGS = 6;
const BLACK = new Color('#1d1f22');

/** A round mat of `rings` rings about its middle. */
function disc(rings: number) {
    const g = new Geo();
    g.vert([0, 0, 0], [0, 1, 0], 0, 0, BLACK);
    for (let r = 1; r <= rings; r++) for (let i = 0; i < SEGS; i++) {
        const a = (i / SEGS) * Math.PI * 2, k = (r / rings) * MAT_R, at = g.vert([Math.cos(a) * k, 0, Math.sin(a) * k], [0, 1, 0], 0, 0, BLACK);
        const next = at - i + ((i + 1) % SEGS);
        if (r === 1) g.idx.push(0, next, at);
        else g.idx.push(at - SEGS, next, at, at - SEGS, next - SEGS, next);
    }
    return g.geometry();
}

/** A mat somebody is on (or just was): the feet on it, in its own frame, and how deep. */
type Live = { mat: Mat | null; mesh: Mesh; feet: { x: number; z: number; deep: number }[]; left: number; deepest: number };

export const Trampolines = component((ctx) => {
    const root = new Group(), material = propMaterial(0.45), flat = disc(1);
    root.name = 'trampolines';
    const all = new InstancedMesh(flat, material, MOST), m4 = new Matrix4();
    all.name = 'trampoline mats';
    all.receiveShadow = true;
    all.frustumCulled = false;
    all.count = 0; all.visible = false;
    root.add(all);
    const live: Live[] = [];
    let version = -1, x0 = 0, z0 = 0;

    const pick = () => {
        version = mats.version; x0 = me.position.x; z0 = me.position.z;
        let n = 0;
        for (const m of allMats()) {
            if (n >= MOST || Math.hypot(m.x - x0, m.z - z0) > FAR || live.some((l) => l.mat === m)) continue;
            all.setMatrixAt(n++, m4.makeTranslation(m.x, m.y - UNDER, m.z));
        }
        all.count = n;
        all.visible = n > 0;
        all.instanceMatrix.needsUpdate = true;
    };
    /** The mat `m`, one that gives. */
    const give = (m: Mat): Live | null => {
        let l = live.find((q) => q.mat === m);
        if (l) return l;
        l = live.find((q) => !q.mat);
        if (!l) {
            if (live.length >= LIVE) return null;
            const mesh = new Mesh(disc(RINGS), material);
            (mesh.geometry.getAttribute('position') as BufferAttribute).setUsage(DynamicDrawUsage);
            mesh.receiveShadow = true;
            root.add(mesh);
            live.push(l = { mat: null, mesh, feet: [], left: 0, deepest: 0 });
        }
        l.mat = m; l.left = 0; l.deepest = 0;
        l.mesh.position.set(m.x, m.y - UNDER, m.z);
        l.mesh.visible = true;
        version = -1;
        return l;
    };
    const step = (x: number, y: number, z: number) => {
        const m = matNear(x, y, z, MAT_R, 4), l = m && give(m);
        if (l) { l.left = 1.2; l.feet.push({ x: x - m.x, z: z - m.z, deep: Math.max(0, m.y - y) }); }
    };
    const draw = (l: Live, t: number) => {
        const p = l.mesh.geometry.getAttribute('position') as BufferAttribute;
        const deep = Math.max(0, ...l.feet.map((f) => f.deep));
        // thrown up, it quivers a little
        if (deep > 0.01) l.deepest = Math.max(l.deepest * 0.98, deep); else l.deepest *= 0.93;
        const quiver = deep > 0.01 ? 0 : l.deepest * 0.22 * Math.sin(t * 0.045);
        for (let i = 0; i < p.count; i++) {
            const x = p.getX(i), z = p.getZ(i), rim = 1 - ((x * x + z * z) / (MAT_R * MAT_R)) ** 2;
            let y = quiver * rim;
            for (const f of l.feet) y = Math.min(y, -f.deep * rim * Math.max(0, 1 - Math.hypot(x - f.x, z - f.z) / 1.35) ** 1.2);
            p.setY(i, y);
        }
        p.needsUpdate = true;
        l.mesh.geometry.computeVertexNormals();
    };

    /** Whether each of the others was in the mat, for the sound. */
    const inMat = new Map<number, boolean>();
    useTimedFrame('studsmattor', (_, dt) => {
        for (const l of live) { l.feet.length = 0; l.left -= dt; }
        if (isBounce(me.anim)) step(me.position.x, me.position.y, me.position.z);
        for (const [id, r] of remotes) {
            if (!isBounce(r.samples[r.samples.length - 1]?.e.anim ?? '')) { if (inMat.size) inMat.delete(id); continue; }
            const g = avatarGroups.get(id), p = g?.position;
            if (!g?.visible || !p) continue;
            const d = Math.hypot(p.x - me.position.x, p.z - me.position.z);
            if (d > FEET) continue;
            step(p.x, p.y, p.z);
            const m = matNear(p.x, p.y, p.z, MAT_R, 4), now = !!m && p.y < m.y - 0.03;
            if (now !== inMat.get(id)) {
                inMat.set(id, now);
                const near = 1 - d / 30;
                if (now) matSound(0.5, near); else upSound('plain', 0.5, near);
            }
        }
        const t = performance.now();
        for (const l of live) {
            if (!l.mat) continue;
            if (l.left <= 0) { l.mat = null; l.mesh.visible = false; version = -1; } else draw(l, t);
        }
        if (version !== mats.version || Math.hypot(me.position.x - x0, me.position.z - z0) > STEP) pick();
    });

    ctx.onUnmounted(() => { flat.dispose(); all.dispose(); for (const l of live) l.mesh.geometry.dispose(); material.dispose(); });
    return () => <primitive object={root} />;
});

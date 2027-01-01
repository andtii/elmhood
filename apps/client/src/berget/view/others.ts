// The other riders in Live (live.ts). One's own rider is some twenty pieces, each its own matter; another is one skinned
// piece, clothes and gear together in its corners' colours, and a coarse one farther off: a draw call each. The jacket's
// colour goes by who it is. Those far off throw no shadow, and those out of sight aren't posed.
import { hashString } from '@elmhood/protocol';
import { BufferAttribute, Color, Group, Vector3, type BufferGeometry, type PerspectiveCamera, type ShaderMaterial } from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { World } from '../features.ts';
import type { Mate } from '../live.ts';
import type { Models } from '../models.ts';
import { NO_INPUT, type Gear } from '../sim.ts';
import { heightAt } from '../terrain.ts';
import { coarse } from './coarse.ts';
import { clothes, gearPieces, hang, RiderView, type Whole } from './rider.ts';
import { skin } from '../../portalgame/body.ts';
import { thing } from './things.ts';

const JACKETS = ['#1c6fd1', '#e3b112', '#178a55', '#c2358f', '#e8622c', '#5b3fc4', '#17a3b8', '#b7332f'].map((c) => new Color(c));
/** So many are drawn, the nearest; in full within `full` m, and at most so far off. */
const FAR = 650;

/** Clothes and one kind of gear in one, each corner in its piece's colour; `box`: the coarse one's grain (m). Gives which corners are the jacket's. */
function whole(models: Models, gear: Gear, box: number): { g: BufferGeometry; jacket: [number, number] } {
    const all: BufferGeometry[] = []; let n = 0, jacket: [number, number] = [0, 0];
    const add = (g0: BufferGeometry, color: Color, put: (g: BufferGeometry) => void, part = '') => {
        g0.computeBoundingSphere(); const g = box ? coarse(g0, box / g0.boundingSphere!.radius) : g0, c = g.getAttribute('position').count; for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k);
        put(g); const col = new Float32Array(c * 3); for (let i = 0; i < c; i++) color.toArray(col, i * 3); g.setAttribute('color', new BufferAttribute(col, 3)); if (part === 'jacket') jacket = [n, n + c]; n += c; all.push(g);
    };
    for (const p of clothes(models.rider)) add(p.g, p.mat.color, (g) => skin(g, p.wear), p.part);
    for (const p of gearPieces(models.gear, gear)) add(p.g, p.mat.color, (g) => hang(g, p.bit));
    const g = mergeGeometries(all)!; for (const k of all) k.dispose(); return { g, jacket };
}
/** The same corners with a jacket (and so colours) of its own. */
function own(o: { g: BufferGeometry }): BufferGeometry { const g = o.g.clone(); for (const k of ['position', 'normal', 'skinIndex', 'skinWeight']) g.setAttribute(k, o.g.getAttribute(k)); g.setIndex(o.g.index); return g; }

export function makeOthers(models: Models, world: World, lite: boolean) {
    const root = new Group(), most = lite ? 6 : 12, full = lite ? 9 : 24, mat: ShaderMaterial = thing({ painted: true, rough: 0.72 }), V = new Vector3(), A = new Vector3();
    const plan = { ski: [whole(models, 'ski', 0), whole(models, 'ski', 0.055)], board: [whole(models, 'board', 0), whole(models, 'board', 0.055)] };
    type Seat = { view: RiderView; all: { o: { jacket: [number, number] }; g: BufferGeometry }[]; pid: string; id: number; dist: number; foot: readonly Vector3[]; last: Vector3[]; pressed: boolean; sweep: number };
    const seats: Seat[] = [];
    const seat = (): Seat => {
        const mk = (g: Gear) => plan[g].map((o) => ({ o, g: own(o) })), s = mk('ski'), b = mk('board'), w: Whole = { ski: s.map((k) => k.g), board: b.map((k) => k.g), mat }, view = new RiderView(models.rider, models.gear, world, undefined, w);
        root.add(view.root); const q: Seat = { view, all: [...s, ...b], pid: '\0', id: -1, dist: 1e9, foot: view.foot, last: [new Vector3(), new Vector3()], pressed: false, sweep: 0 }; seats.push(q); return q;
    };
    const wear = (s: Seat, pid: string) => { s.pid = pid; const c = JACKETS[hashString(pid) % JACKETS.length]!; for (const { o, g } of s.all) { const a = g.getAttribute('color') as BufferAttribute; for (let i = o.jacket[0]; i < o.jacket[1]; i++) a.setXYZ(i, c.r, c.g, c.b); a.needsUpdate = true; } };
    seat(); // (one from the start: its matter is made while the menu is up)
    const roots = () => seats.filter((s) => s.dist > 44).map((s) => s.view.root);
    return {
        root,
        /** those too far off for a shadow */
        get noShade() { return roots(); },
        /** `mates` placed (live.ts), nearest first; `marks` is called for each one drawn near. */
        update(mates: readonly Mate[], at: { x: number; z: number }, cam: PerspectiveCamera, dt: number, marks: (m: Mate, s: Seat) => void) {
            const near = mates.map((m) => ({ m, d: Math.hypot(m.r.x - at.x, m.r.z - at.z) })).sort((a, b) => a.d - b.d).slice(0, most), used = new Set<Seat>();
            const old = near.map(({ m }) => seats.find((s) => s.id === m.id)); old.forEach((s) => s && used.add(s)); cam.getWorldDirection(A);
            near.forEach(({ m, d }, i) => {
                let s = old[i]; if (!s) { s = seats.find((q) => !used.has(q)) ?? seat(); s.id = m.id; s.pressed = false; used.add(s); }
                if (s.pid !== m.pid) wear(s, m.pid); if (m.jumped) s.pressed = false; s.dist = d;
                const r = m.r; if (!r.air && r.rail < 0 && r.down <= 0) r.y = heightAt(world.field.h, r.x, r.z);
                V.set(r.x, r.y + 1, r.z).sub(cam.position); const seen = V.length() < 4 || (V.length() < FAR && V.dot(A) > V.length() * 0.35);
                s.view.root.visible = seen || d < 44; if (!s.view.root.visible) { s.pressed = false; return; }
                s.view.far = d > full; s.view.update(r, m.lean ? LEAN : NO_INPUT, dt); if (d < 36) marks(m, s); else s.pressed = false;
            });
            for (const s of seats) if (!used.has(s)) { s.id = -1; s.view.root.visible = false; s.dist = 1e9; }
        },
        /** Drawn unseen once, so that the graphics card has its program made. */
        first(at: { x: number; y: number; z: number }) { const v = seats[0]!.view; if (v.root.visible) return; v.setGear('ski'); v.root.position.set(at.x, at.y - 3, at.z); v.root.visible = true; },
        dispose() { for (const s of seats) s.view.dispose(); for (const l of Object.values(plan)) for (const o of l) o.g.dispose(); mat.dispose(); },
    };
}
const LEAN = { ...NO_INPUT, lean: 1 };

// Bus stops: a name plate ("Älmhult station  B") under the sign of every stop in the timetable.
// Most stops already have their sign on the map (OSM highway=bus_stop, drawn by the tile props);
// `pnpm buses` matched them (BusStop.pole) and the plate goes on that pole. A stop the map lacks
// gets a pole and sign of its own, facing along the road. All plates share one canvas atlas.
// Built lazily for stops near the player (their tile's terrain must be loaded for the height).
import { component } from 'sigx';
import { useTimedFrame } from '../meter/timing.ts';
import { BufferAttribute, BufferGeometry, CanvasTexture, Color, Group, Mesh, MeshBasicMaterial, MeshStandardMaterial, SRGBColorSpace } from 'three';
import { MeshBuilder, type V3 } from '@elmhood/town-kit';
import { me } from '../state.ts';
import { tileData } from '../world/tileIndex.ts';
import { signSpot } from '../world/props/signSpot.ts';
import { tileId, tileOfWorld } from '@elmhood/protocol';
import { footOf } from './stopFoot.ts';
import { busPlan, startBuses, BUSES_OFF } from './store.ts';
import { project, pointAt, type Prepared } from '@elmhood/buses';

const NEAR = 300, FAR = 420;            // build within / drop beyond (m)
const PLATE_W = 0.62, PLATE_H = 0.2, PLATE_Y = 1.74;   // under the map's sign plate (2.3 m ± 0.35)
const COLS = 4, CELL_W = 256, CELL_H = 64;

type Sign = { key: string; x: number; z: number; a: number; own: boolean; label: string; cell: number };

/** One sign per pole (several GTFS stops may share one, e.g. the station's platforms). */
function signsOf(p: Prepared): Sign[] {
    const by = new Map<string, { x: number; z: number; a: number; own: boolean; name: string; codes: string[] }>();
    for (const s of p.tt.stops) {
        let x = s.x, z = s.z, a = 0, own = true;
        if (s.pole.length === 3) { [x, z, a] = s.pole; own = false; }
        else {
            // our own sign: the plate faces along the nearest bus shape (traffic sees it coming)
            let best = Infinity;
            const o = { x: 0, z: 0, dx: 0, dz: -1 };
            for (const l of p.lines) {
                const pr = project(l, s.x, s.z, best);
                if (pr.off < best) { best = pr.off; pointAt(l, pr.s, o); }
            }
            a = Math.atan2(o.dx, o.dz);
        }
        const key = `${x.toFixed(1)},${z.toFixed(1)}`;
        const e = by.get(key);
        if (e) { if (s.code && !e.codes.includes(s.code)) e.codes.push(s.code); }
        else by.set(key, { x, z, a, own, name: s.name, codes: s.code ? [s.code] : [] });
    }
    return [...by.entries()].map(([key, e], cell) => ({
        key, x: e.x, z: e.z, a: e.a, own: e.own, cell,
        label: e.codes.length && e.codes.length <= 3 ? `${e.name}  ${e.codes.sort().join(' ')}` : e.name,
    }));
}

function atlas(signs: Sign[]): CanvasTexture {
    const rows = Math.ceil(signs.length / COLS);
    const c = document.createElement('canvas');
    c.width = COLS * CELL_W; c.height = Math.max(1, rows) * CELL_H;
    const g = c.getContext('2d')!;
    for (const s of signs) {
        const x0 = (s.cell % COLS) * CELL_W, y0 = Math.floor(s.cell / COLS) * CELL_H;
        g.fillStyle = '#ffffff';
        g.fillRect(x0, y0, CELL_W, CELL_H);
        g.strokeStyle = '#1f6b3a';
        g.lineWidth = 6;
        g.strokeRect(x0 + 3, y0 + 3, CELL_W - 6, CELL_H - 6);
        g.fillStyle = '#16301f';
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        let fs = 34;
        g.font = `bold ${fs}px system-ui, sans-serif`;
        while (fs > 14 && g.measureText(s.label).width > CELL_W - 20) { fs -= 2; g.font = `bold ${fs}px system-ui, sans-serif`; }
        g.fillText(s.label, x0 + CELL_W / 2, y0 + CELL_H / 2 + 1);
    }
    const t = new CanvasTexture(c);
    t.colorSpace = SRGBColorSpace;
    t.anisotropy = 4;
    return t;
}

/** The plate, both faces (text reads the right way from both sides), in the sign's frame (+z front). */
function plateGeometry(s: Sign, rows: number): BufferGeometry {
    const u0 = (s.cell % COLS) / COLS, u1 = u0 + 1 / COLS;
    const v1 = 1 - Math.floor(s.cell / COLS) / rows, v0 = v1 - 1 / rows;
    const hw = PLATE_W / 2, y0 = PLATE_Y - PLATE_H / 2, y1 = PLATE_Y + PLATE_H / 2;
    const zf = 0.065, zb = 0.015;
    const pos = [-hw, y0, zf, hw, y0, zf, hw, y1, zf, -hw, y1, zf, hw, y0, zb, -hw, y0, zb, -hw, y1, zb, hw, y1, zb];
    const uv = [u0, v0, u1, v0, u1, v1, u0, v1, u0, v0, u1, v0, u1, v1, u0, v1];
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
    g.setAttribute('uv', new BufferAttribute(new Float32Array(uv), 2));
    g.setIndex([0, 1, 2, 0, 2, 3, 4, 5, 6, 4, 6, 7]);
    g.computeVertexNormals();
    return g;
}

const GALV = new Color('#a9adb0'), BLUE = new Color('#1457a8'), WHITE = new Color('#f5f5f0');

/** A pole with the blue bus stop sign (like the map's, world/props/signs.ts), +z front. */
function poleGeometry(): BufferGeometry {
    const m = new MeshBuilder();
    const box = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, c: Color) => {
        const p = (x: number, y: number, z: number): V3 => [x, y, z];
        m.quad(p(x0, y1, z0), p(x1, y1, z0), p(x1, y1, z1), p(x0, y1, z1), c, [0, 1, 0]);
        m.quad(p(x0, y0, z0), p(x1, y0, z0), p(x1, y1, z0), p(x0, y1, z0), c, [0, 0, -1]);
        m.quad(p(x0, y0, z1), p(x1, y0, z1), p(x1, y1, z1), p(x0, y1, z1), c, [0, 0, 1]);
        m.quad(p(x0, y0, z0), p(x0, y0, z1), p(x0, y1, z1), p(x0, y1, z0), c, [-1, 0, 0]);
        m.quad(p(x1, y0, z0), p(x1, y0, z1), p(x1, y1, z1), p(x1, y1, z0), c, [1, 0, 0]);
    };
    box(-0.035, 0.035, -0.2, 2.68, -0.035, 0.035, GALV);
    box(-0.31, 0.31, 2.03, 2.65, 0.035, 0.045, WHITE);
    box(-0.29, 0.29, 2.05, 2.63, 0.04, 0.05, BLUE);
    // a white bus on the front: body, windows, wheels
    const f = (x0: number, x1: number, y0: number, y1: number, z: number, c: Color) => m.quad([x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z], c, [0, 0, 1]);
    f(-0.21, 0.21, 2.24, 2.46, 0.052, WHITE);
    for (let i = 0; i < 4; i++) f(-0.18 + i * 0.095, -0.105 + i * 0.095, 2.35, 2.43, 0.054, BLUE);
    for (const x of [-0.15, 0.07]) f(x, x + 0.08, 2.19, 2.25, 0.052, WHITE);
    return m.geometry();
}

export const BusStops = component((ctx) => {
    startBuses();
    const root = new Group();
    root.name = 'bus-stops';
    let signs: Sign[] | null = null;
    let tex: CanvasTexture | null = null, rows = 1;
    const plateMat = new MeshBasicMaterial({ toneMapped: false });
    const poleMat = new MeshStandardMaterial({ vertexColors: true, roughness: 0.6, metalness: 0.2 });
    let poleGeo: BufferGeometry | null = null;
    const built = new Map<string, { g: Group; plate: BufferGeometry; sure: boolean; s: Sign }>();
    let tick = 0, drawnPlan: unknown = null;

    useTimedFrame('bussar', () => {
        if (BUSES_OFF || (tick++ & 15)) return;         // a few times a second is plenty
        const p = busPlan();
        if (p !== drawnPlan) {
            // another town's stops: the plates of the one before go
            for (const b of built.values()) { root.remove(b.g); b.plate.dispose(); }
            built.clear();
            tex?.dispose(); tex = null; signs = null;
            drawnPlan = p;
        }
        if (!p) return;
        if (!signs) {
            signs = signsOf(p);
            rows = Math.max(1, Math.ceil(signs.length / COLS));
            tex = atlas(signs);
            plateMat.map = tex;
            plateMat.needsUpdate = true;
        }
        const mx = me.position.x, mz = me.position.z;
        for (const s of signs) {
            const d = Math.hypot(s.x - mx, s.z - mz);
            const have = built.get(s.key);
            if (have && d > FAR) {
                root.remove(have.g); have.plate.dispose(); built.delete(s.key);
            } else if (!have && d < NEAR) {
                // the map's sign stands where world/props/signs.ts put it (beside a bench it was mapped in),
                // on the street surface its tile gave it there (stopFoot.ts)
                let x = s.x, z = s.z;
                if (!s.own) {
                    const c = tileOfWorld(x, z), t = tileData.get(tileId(c.tx, c.ty));
                    if (!t) continue;
                    [x, z] = signSpot(x, z, t.props);
                }
                const at = footOf(s);
                if (!at) continue;
                const g = new Group();
                g.position.set(x, at.y, z);
                g.rotation.y = s.a;
                const plate = plateGeometry(s, rows);
                g.add(new Mesh(plate, plateMat));
                if (s.own) {
                    poleGeo ??= poleGeometry();
                    const pole = new Mesh(poleGeo, poleMat);
                    pole.castShadow = true;
                    g.add(pole);
                }
                root.add(g);
                built.set(s.key, { g, plate, sure: at.sure, s });
            } else if (have && !have.sure) {
                // put down before its tile's ground was solid, or before the tile gave its sign the pavement's top: again
                const at = footOf(have.s);
                if (at) { have.g.position.y = at.y; have.sure = at.sure; }
            }
        }
    });

    ctx.onUnmounted(() => {
        for (const b of built.values()) b.plate.dispose();
        tex?.dispose(); plateMat.dispose(); poleMat.dispose(); poleGeo?.dispose();
    });
    return () => <primitive object={root} />;
});

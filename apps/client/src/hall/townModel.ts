// The table in Idéverkstan with the middle of town on it, 1:500 and lying as the town does: the
// ground as on the town map, its houses in wood, a flag where something is new and a blinking light
// where somebody builds. Its data is made with the map (tools/scripts/mapimage.ts `townModel`) and
// fetched when you come near; the whole model is two draw calls and the flags.
import {
    BoxGeometry, BufferGeometry, CylinderGeometry, Float32BufferAttribute, Group, Mesh, MeshBasicMaterial, PlaneGeometry, ShapeUtils, SphereGeometry,
    SRGBColorSpace, TextureLoader, Vector2, type Material,
} from 'three';
import { parseTileId, tileBounds, type News, type Work } from '@elmhood/protocol';
import type { TownModel } from '../../../../tools/scripts/mapimage.ts';
import type { HallModel } from './types.ts';
import { insidePolygon } from './geom.ts';

const SCALE = 1 / 500, TOP = 0.86, RIM = 0.05;
/** The table's size (m): the model's and a rim. */
export const TABLE = { w: 1560 * SCALE + RIM * 2, d: 1060 * SCALE + RIM * 2, h: TOP };

const WOOD = [0.87, 0.75, 0.57] as const, HERE = [0.79, 0.31, 0.23] as const;

/** The houses as one geometry, in the model's own metres (x east, z south from its north-west corner, y up). `here`: the house you stand in. */
export function houses(m: TownModel, here: [number, number]): BufferGeometry {
    const pos: number[] = [], col: number[] = [];
    const tri = (p: number[][], c: readonly number[], k: number) => { for (const q of p) { pos.push(q[0]!, q[1]!, q[2]!); col.push(c[0]! * k, c[1]! * k, c[2]! * k); } };
    for (const b of m.houses) {
        const h = (b[0]! / 10) * SCALE * 1.25, ring: [number, number][] = [];       // a little taller than life: they read better from above
        for (let i = 1; i + 1 < b.length; i += 2) ring.push([(b[i]! / 10) * SCALE, (b[i + 1]! / 10) * SCALE]);
        const c = insidePolygon(ring, (here[0] - m.minX) * SCALE, (here[1] - m.minZ) * SCALE) ? HERE : WOOD;
        const cw = ShapeUtils.area(ring.map(([x, z]) => new Vector2(x, z))) > 0;
        ring.forEach((p, i) => {
            const q = ring[(i + 1) % ring.length]!, [a, e] = cw ? [q, p] : [p, q];
            const l = Math.hypot(e[0] - a[0], e[1] - a[1]) || 1, light = 0.62 + 0.14 * ((a[1] - e[1]) / l) + 0.06 * ((e[0] - a[0]) / l);
            tri([[a[0], 0, a[1]], [e[0], 0, e[1]], [e[0], h, e[1]]], c, light);
            tri([[a[0], 0, a[1]], [e[0], h, e[1]], [a[0], h, a[1]]], c, light);
        });
        for (const f of ShapeUtils.triangulateShape(ring.map(([x, z]) => new Vector2(x, z)), [])) {
            const t = f.map((i) => [ring[i]![0], h, ring[i]![1]]);
            const up = (t[1]![2]! - t[0]![2]!) * (t[2]![0]! - t[0]![0]!) - (t[1]![0]! - t[0]![0]!) * (t[2]![2]! - t[0]![2]!) > 0;
            tri(up ? t : [t[0]!, t[2]!, t[1]!], c, 1);
        }
    }
    const g = new BufferGeometry();
    g.setAttribute('position', new Float32BufferAttribute(pos, 3));
    g.setAttribute('color', new Float32BufferAttribute(col, 3));
    return g;
}

export class ModelTable {
    readonly group = new Group();
    private ground: Group = new Group();
    private marks = new Group();
    private lights: Mesh[] = [];
    private data: TownModel | null = null;
    private asked = false;
    private marked = '';
    private mats: Material[] = [];
    readonly at: HallModel;
    private flag: { pole: CylinderGeometry; cloth: PlaneGeometry; lamp: SphereGeometry; steel: MeshBasicMaterial; red: MeshBasicMaterial; gold: MeshBasicMaterial; amber: MeshBasicMaterial };

    constructor(at: HallModel) {
        this.at = at;
        this.group.position.set(...at.centre);
        this.group.rotation.y = Math.atan2(-at.east[2], at.east[0]);
        const mat = (color: string) => { const m = new MeshBasicMaterial({ color }); this.mats.push(m); return m; };
        const top = new Mesh(new BoxGeometry(TABLE.w, 0.06, TABLE.d), mat('#C9A97C'));
        top.position.y = TOP - 0.03;
        const foot = new Mesh(new BoxGeometry(TABLE.w - 0.7, TOP - 0.06, TABLE.d - 0.7), mat('#E7E2D8'));
        foot.position.y = (TOP - 0.06) / 2;
        this.group.add(top, foot);
        // the ground's corner, so everything on it is in the model's metres
        this.ground.position.set(-TABLE.w / 2 + RIM, TOP + 0.002, -TABLE.d / 2 + RIM);
        this.ground.add(this.marks);
        this.group.add(this.ground);
        this.flag = {
            pole: new CylinderGeometry(0.0022, 0.0022, 0.11, 5), cloth: new PlaneGeometry(0.052, 0.032), lamp: new SphereGeometry(0.011, 8, 6),
            steel: mat('#5C6270') as MeshBasicMaterial, red: mat('#C9503A') as MeshBasicMaterial, gold: mat('#F2C14E') as MeshBasicMaterial, amber: mat('#FFB02E') as MeshBasicMaterial,
        };
        for (const m of [this.flag.red, this.flag.gold]) m.side = 2;
    }

    /** Fetches what stands on it, once. */
    load() {
        if (this.asked) return;
        this.asked = true;
        const base = `${import.meta.env.BASE_URL}map/`;
        void fetch(`${base}model.json`).then((r) => (r.ok ? r.json() as Promise<TownModel> : Promise.reject(new Error(String(r.status))))).then((m) => {
            const w = m.w * SCALE, d = m.d * SCALE;
            const tex = new TextureLoader().load(base + m.picture);
            tex.colorSpace = SRGBColorSpace; tex.anisotropy = 8;
            const mat = new MeshBasicMaterial({ map: tex, toneMapped: false, color: '#dedcd6' }), wood = new MeshBasicMaterial({ vertexColors: true, toneMapped: false, color: '#f0eee8' });
            this.mats.push(mat, wood);
            const land = new Mesh(new PlaneGeometry(w, d).rotateX(-Math.PI / 2).translate(w / 2, 0, d / 2), mat);
            this.ground.add(land, new Mesh(houses(m, [this.at.centre[0], this.at.centre[2]]), wood));
            this.data = m;
        }, () => { this.asked = false; });
    }

    /** Flags for the news (the one on the big screen in red and higher), lights for the work in a tile. */
    mark(news: News[], up: string, work: Work[]) {
        const m = this.data;
        if (!m) return;
        const key = `${news.map((n) => n.id).join()}|${up}|${work.map((w) => w.lane).join()}`;
        if (key === this.marked) return;
        this.marked = key;
        this.marks.clear();
        this.lights = [];
        const place = (x: number, z: number): [number, number] | null => {
            const px = (x - m.minX) * SCALE, pz = (z - m.minZ) * SCALE;
            return px > 0 && pz > 0 && px < m.w * SCALE && pz < m.d * SCALE ? [px, pz] : null;
        };
        const f = this.flag;
        for (const n of news) {
            const p = n.at && place(n.at.x, n.at.z);
            if (!p) continue;
            const now = n.id === up, h = now ? 0.15 : 0.1, g = new Group();
            const pole = new Mesh(f.pole, f.steel), cloth = new Mesh(f.cloth, now ? f.red : f.gold);
            pole.scale.y = h / 0.11; pole.position.y = h / 2;
            cloth.position.set(0.027, h - 0.018, 0);
            g.add(pole, cloth);
            g.position.set(p[0], 0, p[1]);
            this.marks.add(g);
        }
        for (const w of work) {
            if (!/^[+-]\d+_[+-]\d+$/.test(w.lane)) continue;
            const t = parseTileId(w.lane), b = tileBounds(t.tx, t.ty), p = place((b.minX + b.maxX) / 2, (b.minZ + b.maxZ) / 2);
            if (!p) continue;
            const lamp = new Mesh(f.lamp, f.amber);
            lamp.position.set(p[0], 0.045, p[1]);
            this.marks.add(lamp);
            this.lights.push(lamp);
        }
    }

    /** The lights blink together, by the shared clock (ms). */
    blink(now: number) {
        const s = now % 1400 < 800 ? 1 : 0.45;
        for (const l of this.lights) l.scale.setScalar(s);
    }

    dispose() {
        this.group.traverse((o) => { if (o instanceof Mesh) o.geometry.dispose(); });
        for (const m of this.mats) { (m as MeshBasicMaterial).map?.dispose(); m.dispose(); }
        this.flag.pole.dispose(); this.flag.cloth.dispose(); this.flag.lamp.dispose();
    }
}

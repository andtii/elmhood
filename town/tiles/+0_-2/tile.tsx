// Hand-placed things for tile +0_-2: fences, hedges and garden walls, the yards' furniture, benches,
// bicycle stands, signs (yards.ts). Tables, parasols and what the antique shop puts out stand there
// from May to September.
import { component } from 'sigx';
import { Collider } from '@sigx/three-rapier';
import { Group, Mesh, type Object3D } from 'three';
import { SignSheet, type GenTile } from '@elmhood/town-kit';
import type { TileLayerProps } from '../../../apps/client/src/world/detail.ts';
import type { Trimesh } from '../../../apps/client/src/world/packed.ts';
import { environment } from '../../../apps/client/src/sky/environment.ts';
import { buildGardens } from '../../../apps/client/src/world/gardens/gardens.ts';
import type { Garden } from '../../../apps/client/src/world/gardens/plan.ts';
import { buildBarriers } from '../../../apps/client/src/world/nature/barriers.ts';
import { Geo, hex, type V3 } from '../../../apps/client/src/world/nature/geo.ts';
import { propMaterial } from '../../../apps/client/src/world/nature/materials.ts';
import { buildTrees } from '../../../apps/client/src/world/nature/trees.ts';
import { buildProps } from '../../../apps/client/src/world/props/furniture.ts';
import { SOLID, model, type ModelKind } from './models.ts';
import * as yards from './yards.ts';
import { inParts } from '../../../apps/client/src/world/steps.ts';

const mat = propMaterial(0.45);

const garden = (things: Garden['things']): Garden => ({ id: 'yards', plot: [], fences: [], strips: [], things });

/** The tile's own models in one mesh, and the boxes you bump into. */
function own(list: readonly yards.Placed<ModelKind>[], heightAt: (x: number, z: number) => number) {
    const g = new Geo(), v: number[] = [], idx: number[] = [];
    for (const it of list) {
        const y = heightAt(it.x, it.z), box = SOLID[it.kind];
        g.append(model(it.kind, it.v), [it.x, y, it.z], it.yaw);
        if (!box) continue;
        const [hw, h, hd] = box, c = Math.cos(it.yaw), s = Math.sin(it.yaw), k = v.length / 3;
        for (const yy of [y - 0.3, y + h]) for (const [a, b] of [[-hw, -hd], [hw, -hd], [hw, hd], [-hw, hd]]) v.push(it.x + a * c + b * s, yy, it.z - a * s + b * c);
        for (const [p, q, r, u] of [[4, 7, 6, 5], [0, 4, 5, 1], [1, 5, 6, 2], [2, 6, 7, 3], [3, 7, 4, 0]]) idx.push(k + p, k + q, k + r, k + p, k + r, k + u);
    }
    return { g, v, idx };
}

const BRICK = hex('#8a5848'), STONE = hex('#77736a'), BROWN = hex('#5d4330');

/** The walls and picket fences along their lines, stepping with the ground; `col`: what you bump into. */
function walls(g: Geo, col: { v: number[]; idx: number[] }, heightAt: (x: number, z: number) => number) {
    for (const { kind, h, pts } of yards.walls) for (let i = 0; i + 1 < pts.length; i++) {
        const [a, b] = [pts[i], pts[i + 1]], dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz), yaw = Math.atan2(-dz, dx);
        const at = (d: number): V3 => { const x = a[0] + (dx * d) / L, z = a[1] + (dz * d) / L; return [x, heightAt(x, z), z]; };
        const step = kind === 'pickets' ? 0.22 : kind === 'stone' ? 0.6 : 1, n = Math.max(1, Math.round(L / step)), w = L / n / 2;
        for (let k = 0; k < n; k++) {
            const box = new Geo(), shade = 0.88 + 0.24 * ((k * 7 + i * 3) % 5) / 4;
            if (kind === 'pickets') {
                box.box([-0.05, 0.08, 0], [0.05, h, 0.02], BROWN);
                for (const y of [0.3, h - 0.25]) box.box([-w, y, -0.04], [w, y + 0.07, 0], BROWN);
                if (k % 9 === 0) box.box([-0.05, -0.3, -0.12], [0.05, h + 0.05, -0.04], BROWN);
            } else {
                const hw = kind === 'brick' ? 0.14 : 0.24, c = kind === 'brick' ? BRICK : STONE.clone().multiplyScalar(shade);
                box.box([-w, -0.4, -hw], [w, kind === 'stone' ? h * (0.94 + 0.06 * shade) : h, hw], c);
                if (kind === 'brick') box.box([-w, h, -0.19], [w, h + 0.07, 0.19], STONE);
            }
            g.append(box, at((k + 0.5) * w * 2), yaw);
        }
        const m = Math.max(1, Math.round(L / 4)), nx = (-dz / L) * 0.15, nz = (dx / L) * 0.15;
        for (let k = 0; k < m; k++) {
            const p = at((k * L) / m), q = at(((k + 1) * L) / m), o = col.v.length / 3;
            for (const top of [-0.3, h]) for (const [e, s] of [[p, -1], [q, -1], [q, 1], [p, 1]] as const) col.v.push(e[0] + s * nx, e[1] + top, e[2] + s * nz);
            for (const [c, d, e, f] of [[4, 7, 6, 5], [0, 4, 5, 1], [1, 5, 6, 2], [2, 6, 7, 3], [3, 7, 4, 0]]) col.idx.push(o + c, o + d, o + e, o + c, o + e, o + f);
        }
    }
}

/** Slabs laid in the grass and the split rail fences. */
function ground(g: Geo, heightAt: (x: number, z: number) => number) {
    const stone = hex('#8f8d88'), wood = hex('#8a7357');
    for (const line of yards.slabs) for (let i = 0; i + 1 < line.length; i++) {
        const [a, b] = [line[i], line[i + 1]], dx = b[0] - a[0], dz = b[1] - a[1], n = Math.max(1, Math.round(Math.hypot(dx, dz) / 0.75));
        for (let k = 0; k < n; k++) {
            const x = a[0] + (dx * (k + 0.5)) / n, z = a[1] + (dz * (k + 0.5)) / n, slab = new Geo();
            slab.box([-0.5, -0.2, -0.3], [0.5, 0.035, 0.3], stone.clone().multiplyScalar(0.9 + 0.15 * ((k * 7) % 3) / 2));
            g.append(slab, [x, heightAt(x, z), z], Math.atan2(dx, dz));
        }
    }
    for (const line of yards.rails) for (let i = 0; i + 1 < line.length; i++) {
        const [a, b] = [line[i], line[i + 1]], n = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / 2.4));
        const at = (k: number, h: number): V3 => { const x = a[0] + ((b[0] - a[0]) * k) / n, z = a[1] + ((b[1] - a[1]) * k) / n; return [x, heightAt(x, z) + h, z]; };
        for (let k = 0; k <= n; k++) g.tube(at(k, -0.2), at(k, 1.05), 0.06, 0.05, 6, wood);
        for (let k = 0; k < n; k++) for (const h of [0.45, 0.85]) g.tube(at(k, h), at(k + 1, h), 0.045, 0.045, 5, wood);
    }
}

export default component<TileLayerProps>((ctx) => {
    const { tile, heightAt } = ctx.props;
    const root = new Group(), summer = new Group();
    // what is solid of it comes with the last part (walls, fences, furniture: none of it a floor)
    const ui = ctx.signal({ colliders: [] as Trimesh[] });
    const made: ({ dispose(): void } | null)[] = [];
    const signs = new SignSheet();
    made.push(signs);
    const season = () => { const month = Number(environment.date.slice(5, 7)); summer.visible = month >= 5 && month <= 9; };
    season();
    const timer = window.setInterval(season, 5000);
    ctx.onUnmounted(() => { clearInterval(timer); for (const m of made) m?.dispose(); });
    const mesh = (g: Geo, into: Group) => {
        const geo = g.geometry(), m = new Mesh(geo, mat);
        m.castShadow = m.receiveShadow = true;
        made.push(geo);
        into.add(m);
    };

    // a part a step (world/steps.ts): the tile's own models and slabs, the walls, the summer's
    // things, the gardens' things in two halves, hedges and furniture, the trees, the signs
    void inParts(ctx, root, (function* () {
        const solid = own(yards.models, heightAt);
        ground(solid.g, heightAt);
        yield;
        walls(solid.g, solid, heightAt);
        mesh(solid.g, root);
        yield;
        mesh(own(yards.summerModels, heightAt).g, summer);
        root.add(summer);
        yield;
        const colliders: Trimesh[] = [{ vertices: Float32Array.from(solid.v), indices: Uint32Array.from(solid.idx) }];
        const add = (p: { object: Object3D; collider?: Trimesh | null; dispose(): void } | null, into = root) => {
            if (!p) return;
            into.add(p.object);
            made.push(p);
            if (p.collider) colliders.push(p.collider);
        };
        const half = Math.ceil(yards.things.length / 2);
        add(buildGardens(tile, [garden(yards.things.slice(0, half))]));
        yield;
        add(buildGardens(tile, [garden(yards.things.slice(half))]));
        yield;
        const bare: GenTile = { ...tile, barriers: yards.barriers, props: yards.props as GenTile['props'] };
        add(buildBarriers(bare, []));
        add(buildProps(bare));
        yield;
        add(buildTrees(tile, yards.conifers.map(([x, z, s]) => ({ sp: 'spruce' as const, x, y: heightAt(x, z) - 0.1, z, yaw: x * 3, s, sy: s * 1.1, hsl: [0.28, 0.25, 0.75] as [number, number, number] }))));
        yield;
        const tables = buildGardens(tile, [garden(yards.summerThings)]);
        if (tables) { summer.add(tables.object); made.push(tables); }

        // the two signs on stands
        const sign = (kind: ModelKind, w: number, y: number, h: number, o: Parameters<SignSheet['add']>[3]) => {
            const it = yards.models.find((m) => m.kind === kind);
            if (!it) return;
            const c = Math.cos(it.yaw), s = Math.sin(it.yaw), gy = heightAt(it.x, it.z);
            // both sides read
            for (const d of [1, -1]) {
                const at = (a: number): V3 => [it.x + d * (a * c + 0.06 * s), gy + y, it.z + d * (0.06 * c - a * s)];
                signs.add(at(-w / 2), at(w / 2), h, o);
            }
        };
        sign('antiqueSign', 1.7, 1.38, 0.46, { text: 'ANTIKT', fg: '#f2efe4', bg: '#2f3a35' });
        sign('antiqueSign', 1.7, 0.84, 0.46, { text: 'LOPPIS', fg: '#f2efe4', bg: '#2f3a35' });
        sign('hotelSign', 1.55, 0.85, 0.5, { text: 'Sofia Hotel', fg: '#3a4a56', bg: '#efe9da', font: 'Georgia, serif' });
        const sheet = signs.build();
        if (sheet) root.add(sheet);
        ui.colliders = colliders;
    })(), `${tile.id} tile`).catch((e: unknown) => console.warn('tile +0_-2:', e));

    return () => (
        <group>
            <primitive object={root} />
            {ui.colliders.map((c) => <Collider shape="trimesh" args={[c.vertices, c.indices]} />)}
        </group>
    );
});

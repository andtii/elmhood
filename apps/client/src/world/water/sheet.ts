// One sheet per tile or light cell. Only cells around the eye borrow a
// fine mesh. Return it to the pool on leaving so a long crossing doesn't
// keep a strip of detailed water all the way to Diö.
import { BufferAttribute, BufferGeometry, Mesh } from 'three';
import { sampleGrid } from '../../../../../packages/protocol/src/pastEdge.ts';
import { subdivide, type WaterTriangles } from './refine.ts';
import { waveScale } from './waves.ts';
import { lakeRoom } from './surface.ts';
import { WATER_ORDER, waterMaterial } from './material.ts';

type Grid = Parameters<typeof sampleGrid>[0];
const cells: Sheet[] = [];
const pool: Patch[] = [];
const STEP = 8, LIFT = 15;

class Patch implements WaterTriangles {
    geometry = new BufferGeometry();
    private pos = new BufferAttribute(new Float32Array(0), 3);
    private info = new BufferAttribute(new Float32Array(0), 2);
    private used = 0;
    private grid: Grid | null = null;
    private x = Infinity;
    private z = Infinity;
    private room = 0;

    private vertex(x: number, y: number, z: number) {
        this.pos.setXYZ(this.used, x, y, z);
        const depth = Math.max(0, y - sampleGrid(this.grid!, x, z));
        this.info.setXY(this.used++, depth, this.room * waveScale(12, depth));
    }
    face(ax: number, az: number, bx: number, bz: number, cx: number, cz: number, level: number) {
        if (this.used + 3 > this.pos.count) {
            const size = Math.max(8192, this.pos.count * 2);
            const p = new Float32Array(size * 3), d = new Float32Array(size * 2);
            p.set(this.pos.array); d.set(this.info.array);
            this.geometry.dispose();
            this.pos = new BufferAttribute(p, 3);
            this.info = new BufferAttribute(d, 2);
            this.geometry.setAttribute('position', this.pos);
            this.geometry.setAttribute('aLake', this.info);
        }
        this.vertex(ax, level, az); this.vertex(bx, level, bz); this.vertex(cx, level, cz);
    }

    fill(sheet: Sheet, x: number, z: number, force: boolean) {
        if (!force && this.x === x && this.z === z) return;
        this.grid = sheet.grid;
        this.x = x; this.z = z;
        this.used = 0;
        const p = sheet.base.getAttribute('position');
        for (let i = 0; i < p.count; i += 3) {
            const ax = p.getX(i), az = p.getZ(i), bx = p.getX(i + 1), bz = p.getZ(i + 1), cx = p.getX(i + 2), cz = p.getZ(i + 2);
            const y = p.getY(i);
            this.room = lakeRoom(y);
            // Coarse edges are at most 10 m. Include every face that can
            // touch a lifted vertex, even just before the next grid snap.
            if (((ax + bx + cx) / 3 - x) ** 2 + ((az + bz + cz) / 3 - z) ** 2 < (LIFT + 13) ** 2)
                subdivide(this, 0.79, ax, az, bx, bz, cx, cz, y, x, z);
            else this.face(ax, az, bx, bz, cx, cz, y);
        }
        this.grid = null;
        this.geometry.userData.keepVertices = true; // refilled as the eye moves
        this.geometry.boundingSphere = sheet.base.boundingSphere;
        this.geometry.setDrawRange(0, this.used);
        this.pos.needsUpdate = this.info.needsUpdate = true;
    }
}

class Sheet {
    object: Mesh;
    patch: Patch | null = null;
    base: BufferGeometry;
    grid: Grid;
    constructor(base: BufferGeometry, grid: Grid, name: string) {
        this.base = base; this.grid = grid;
        base.userData.keepVertices = true; // source of the fine mesh when we come closer
        base.computeBoundingSphere();
        base.boundingSphere!.radius += 0.3;
        this.object = new Mesh(base, waterMaterial());
        this.object.renderOrder = WATER_ORDER;
        this.object.receiveShadow = true;
        this.object.name = name;
        cells.push(this);
    }
    release() {
        if (!this.patch) return;
        pool.push(this.patch);
        this.object.geometry = this.base;
        this.patch = null;
    }
    dispose() {
        this.release();
        cells.splice(cells.indexOf(this), 1);
        this.base.dispose();
        if (!cells.length) while (pool.length) pool.pop()!.geometry.dispose();
    }
}

export function detailWater(px: number, pz: number) {
    const x = Math.round(px / STEP) * STEP, z = Math.round(pz / STEP) * STEP;
    for (let i = 0; i < cells.length; i++) {
        const cell = cells[i]!;
        const g = cell.grid, r = (g.n - 1) * g.step / 2;
        if (Math.abs(x - g.origin[0] - r) > r + 40 || Math.abs(z - g.origin[1] - r) > r + 40) { cell.release(); continue; }
        const fresh = !cell.patch;
        const patch = cell.patch ??= pool.pop() ?? new Patch();
        patch.fill(cell, x, z, fresh);
        cell.object.geometry = patch.geometry;
    }
}

export function waterSheet(pos: ArrayLike<number>, index: ArrayLike<number>, grid: Grid, name: string) {
    const p: number[] = [], info: number[] = [];
    const vertex = (x: number, y: number, z: number) => {
        p.push(x, y, z);
        const depth = Math.max(0, y - sampleGrid(grid, x, z));
        info.push(depth, lakeRoom(y) * waveScale(12, depth));
    };
    const sink: WaterTriangles = { face(ax, az, bx, bz, cx, cz, y) {
        vertex(ax, y, az); vertex(bx, y, bz); vertex(cx, y, cz);
    } };
    for (let i = 0; i < index.length; i += 3) {
        const a = index[i]! * 3, b = index[i + 1]! * 3, c = index[i + 2]! * 3;
        subdivide(sink, 100, pos[a]!, pos[a + 2]!, pos[b]!, pos[b + 2]!, pos[c]!, pos[c + 2]!, pos[a + 1]!);
    }
    const base = new BufferGeometry();
    base.setAttribute('position', new BufferAttribute(Float32Array.from(p), 3));
    base.setAttribute('aLake', new BufferAttribute(Float32Array.from(info), 2));
    return new Sheet(base, grid, name);
}

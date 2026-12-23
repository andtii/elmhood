// Every house of the kommun, a mesh a square kilometre, put up by a few workers while the loading screen is there.
import { BufferAttribute, BufferGeometry, Float16BufferAttribute, Group, Mesh, Sphere, Vector3, type Camera, type Material } from 'three';
import type { Ground } from '../land.ts';
import type { HousesJob, HousesMade } from '../houses.worker.ts';
import type { LandHouse } from '../landFile.ts';

const CHUNK = 1000;
export function makeHouses(g: Ground, mat: Material, reach: number) {
    const root = new Group(), by = new Map<string, LandHouse[]>(); let verts = 0, tris = 0;
    for (const h of g.land.things.houses) { const k = `${Math.floor(h.o[0] / CHUNK)}_${Math.floor(h.o[1] / CHUNK)}`; const l = by.get(k); if (l) l.push(h); else by.set(k, [h]); }
    const jobs: HousesJob[] = [...by].map(([k, houses], id) => { const [i, j] = k.split('_').map(Number); return { id, x: i! * CHUNK, z: j! * CHUNK, houses }; }).sort((a, b) => Math.hypot(a.x, a.z) - Math.hypot(b.x, b.z)), at = new Map(jobs.map((j) => [j.id, j]));
    const n = Math.min(4, Math.max(1, (navigator.hardwareConcurrency || 4) - 2)), workers: Worker[] = []; let next = 0, left = jobs.length, gone = false;
    const done = new Promise<void>((ok) => {
        if (!left) ok();
        for (let w = 0; w < n; w++) {
            const k = new Worker(new URL('../houses.worker.ts', import.meta.url), { type: 'module' }); workers.push(k);
            const give = () => { const j = jobs[next++]; if (j) k.postMessage(j); else k.terminate(); };
            k.onmessage = (e: MessageEvent<HousesMade>) => {
                if (gone) return; const r = e.data, j = at.get(r.id)!;
                if (r.verts) {
                    const q = new BufferGeometry(); for (const [name, a] of Object.entries(r.attrs)) q.setAttribute(name, a.half ? new Float16BufferAttribute(a.a as never, a.n) : new BufferAttribute(a.a as never, a.n, a.norm)); if (r.index) q.setIndex(new BufferAttribute(r.index, 1));
                    q.computeBoundingBox(); q.boundingSphere = q.boundingBox!.getBoundingSphere(new Sphere()); const m = new Mesh(q, mat); m.position.set(j.x, 0, j.z); m.matrixAutoUpdate = false; m.updateMatrix(); m.renderOrder = 2; root.add(m); verts += r.verts; tris += (r.index?.length ?? r.verts) / 3;
                }
                if (!--left) ok(); give();
            };
            give();
        }
    });
    const V = new Vector3();
    return { root, done, get verts() { return verts; }, get tris() { return tris; }, update(cam: Camera) { for (const m of root.children as Mesh[]) { V.copy(m.geometry.boundingSphere!.center).add(m.position); m.visible = V.distanceTo(cam.position) - m.geometry.boundingSphere!.radius < reach; } }, dispose() { gone = true; for (const w of workers) w.terminate(); for (const m of root.children as Mesh[]) m.geometry.dispose(); root.clear(); } };
}

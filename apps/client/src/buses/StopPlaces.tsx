// The strips of asphalt to stand on at the bus stops between the towns, and at those in the villages that have no pavement (stopPlace.ts), near the player: drawn with
// the streets' own material (its wear, snow and wet), solid, and a floor for whoever gets off a bus there. Inside
// <Physics>; the poles and their signs are BusStops.tsx's, and stand on them.
import { component } from 'sigx';
import { Group, Mesh } from 'three';
import { useRapier } from '@sigx/three-rapier';
import { solidMesh } from '../physics/solidMesh.ts';
import { useTimedFrame } from '../meter/timing.ts';
import { me } from '../state.ts';
import { SurfaceBuilder, tint, type Tint } from '../world/ground/builder.ts';
import { KERB as STONE, PAVEMENT } from '../world/ground/asphalt.ts';
import { surfaceMaterial } from '../world/ground/materials.ts';
import { SURF } from '../world/ground/surf.ts';
import { groundColliders } from '../world/ground/groundRay.ts';
import { dropCollider } from '../physics/dropCollider.ts';
import { addFloor, heightAt, removeFloor } from '../world/terrain.ts';
import { BUSES_OFF, busPlan, homePlan } from './store.ts';
import type { Prepared } from '@elmhood/buses';
import { noGrass } from '../world/nature/noGrass.ts';
import { INNER, OUTER, placeTop, room, stopPlace, stopsIn, stopsOut, type Section, type StopOut } from './stopPlace.ts';
import { tileId, tileOfWorld } from '@elmhood/protocol';
import { hasTile, tileData } from '../world/tileIndex.ts';

const NEAR = 260, FAR = 320;        // build within / drop beyond (m)
const KERB_W = 0.14, DEEP = 0.6;    // the kerb stone's width; how far down its sides go into the ground (m)
const WALK = tint(PAVEMENT), KERB = tint(STONE);

/** The strip: a kerb stone along the road, asphalt behind it, and its sides down into the ground. */
function build(p: Section[]): SurfaceBuilder {
    const b = new SurfaceBuilder();
    const rows = p.map((s) => {
        const wx = s.out[0] - s.in[0], wz = s.out[1] - s.in[1], w = Math.hypot(wx, wz), nx = wx / w, nz = wz / w;
        const at = (m: number, y: number, n: [number, number, number], c: Tint, u: number, k: number) => b.v(s.in[0] + nx * m, y, s.in[1] + nz * m, ...n, c, s.a, u, k, 0.92);
        const yk = s.yIn + (s.yOut - s.yIn) * (KERB_W / w);
        return [
            [at(0, s.yIn - DEEP, [-nx, 0, -nz], KERB, 0, SURF.kerb), at(0, s.yIn, [-nx, 0, -nz], KERB, DEEP, SURF.kerb)],
            [at(0, s.yIn, [0, 1, 0], KERB, 0, SURF.kerb), at(KERB_W, yk, [0, 1, 0], KERB, KERB_W, SURF.kerb)],
            [at(KERB_W, yk, [0, 1, 0], WALK, 0, SURF.asphalt), at(w, s.yOut, [0, 1, 0], WALK, w, SURF.asphalt)],
            [at(w, s.yOut, [nx, 0, nz], WALK, 0, SURF.asphalt), at(w, s.yOut - DEEP, [nx, 0, nz], WALK, DEEP, SURF.asphalt)],
        ].map((v) => ({ v, nx, nz }));
    });
    for (let i = 0; i + 1 < rows.length; i++) for (let k = 0; k < 4; k++) {
        const { v: [a0, a1], nx, nz } = rows[i]![k]!, [b0, b1] = rows[i + 1]![k]!.v;
        if (k === 1 || k === 2) { b.triUp(a0!, a1!, b1!, true); b.triUp(a0!, b1!, b0!, true); }
        else b.quadFacing(a0!, a1!, b1!, b0!, k ? nx : -nx, k ? nz : -nz, true);
    }
    return b;
}

type Made = { s: StopOut; place: Section[]; mesh: Mesh; collider: number };

export const StopPlaces = component((ctx) => {
    if (BUSES_OFF) return () => null;
    const root = new Group(), rapier = useRapier(), made = new Map<string, Made>();
    root.name = 'bus-stop-places';
    let stops: StopOut[] = [], inTown = new Set<StopOut>(), plan: Prepared | null = null, wait = 0;
    const drop = (m: Made) => {
        dropCollider(rapier.world, m.collider);
        groundColliders.delete(m.collider);
        removeFloor(m.s.key);
        noGrass.drop(m.s.key);
        root.remove(m.mesh); m.mesh.geometry.dispose();
        made.delete(m.s.key);
    };
    useTimedFrame('bussar', (_s, dt) => {
        if ((wait -= dt) > 0) return;
        wait = 0.4;
        const p = busPlan(), { world, rapier: R } = rapier;
        if (p !== plan) { for (const m of [...made.values()]) drop(m); plan = p; inTown = new Set(p && p !== homePlan() ? stopsIn(p) : []); stops = p ? [...stopsOut(p), ...inTown] : []; }
        if (!world || !R) return;
        for (const s of stops) {
            const d = Math.hypot(s.x - me.position.x, s.z - me.position.z), have = made.get(s.key);
            if (have ? d < FAR : d > NEAR) continue;
            if (have) { drop(have); continue; }
            const place = stopPlace(s, heightAt);
            if (!place) continue;
            if (inTown.has(s)) {
                const c = tileOfWorld(s.x, s.z), id = tileId(c.tx, c.ty), t = tileData.get(id);
                // (one of the village's stops outside its tiles stands by a country road, as those between the towns)
                if (!t && hasTile(id) !== false) continue;
                if (t && !room(s, place, t)) { stops = stops.filter((o) => o !== s); continue; }
            }
            const b = build(place), t = b.trimesh()!, mesh = new Mesh(b.geometry()!, surfaceMaterial);
            mesh.receiveShadow = true;
            root.add(mesh);
            const collider = solidMesh(world, R, t);
            groundColliders.add(collider);          // the pole stands on it (stopFoot.ts), and what is dropped there
            noGrass.put(s.key, { pts: place.map((c) => [(c.in[0] + c.out[0]) / 2, (c.in[1] + c.out[1]) / 2] as const), off: (OUTER - INNER) / 2 });
            addFloor(s.key, (x, z) => placeTop(place, x, z));
            made.set(s.key, { s, place, mesh, collider });
        }
    });
    ctx.onUnmounted(() => { for (const m of [...made.values()]) drop(m); });
    return () => <primitive object={root} />;
});

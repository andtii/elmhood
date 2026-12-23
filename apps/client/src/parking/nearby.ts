// The parked cars round the player: which bays are near, what stands in them, and their pose on
// the ground. Shared by the drawing (ParkedCars.tsx) and the colliders (ParkedColliders.tsx).
import { Matrix4, Vector3 } from 'three';
import { environment } from '../sky/environment.ts';
import { LITEST, LITE } from '../device.ts';
import { heightAt } from '../world/terrain.ts';
import { streetData, tileData } from '../world/tileIndex.ts';
import { ROAD_LIFT } from '../world/ground/roads.ts';
import { beforeGarage, carIn, garageCars, gardenCars, stallsOf, type Stall, type When } from './parked.ts';

/** `?parked=off`: no parked cars (the browser check's runs). */
export const OFF = typeof location !== 'undefined' && new URLSearchParams(location.search).get('parked') === 'off';
/** How far off (m) and how many are drawn. */
export const VIEW = LITEST ? 150 : LITE ? 190 : 260, MOST = LITEST ? 110 : LITE ? 150 : 280;
/** A car comes or goes only when the player is farther away than this (m). */
const UNSEEN = 60;

export type Parked = { x: number; z: number; kind: number; m: Matrix4; d2: number; stall: Stall };

const byTile = new Map<string, Stall[]>();
/** what stands in each bay that has been in view: kept while it is */
const shown = new WeakMap<Stall, number>();
const poses = new WeakMap<Stall, Matrix4>();
/** nearest first */
export const nearby: Parked[] = [];

const ax = new Vector3(), ay = new Vector3(), az = new Vector3();
/** A car's matrix at a bay: its four wheels' ground gives its height and tilt; null before that is loaded. */
function pose(s: Stall): Matrix4 | null {
    const fx = -Math.sin(s.yaw), fz = -Math.cos(s.yaw), l = 1.35, w = 0.75; // right = (-fz, fx)
    const f = heightAt(s.x + fx * l, s.z + fz * l), b = heightAt(s.x - fx * l, s.z - fz * l);
    const r = heightAt(s.x - fz * w, s.z + fx * w), q = heightAt(s.x + fz * w, s.z - fx * w);
    if (f === null || b === null || r === null || q === null) return null;
    az.set(-fx * 2 * l, b - f, -fz * 2 * l).normalize();
    ax.set(-fz * 2 * w, r - q, fx * 2 * w).normalize();
    ay.crossVectors(az, ax).normalize();
    ax.crossVectors(ay, az);
    return new Matrix4().makeBasis(ax, ay, az).setPosition(s.x, (f + b + r + q) / 4 + ROAD_LIFT, s.z);
}

const now = (): When => ({ hour: environment.hour, weekday: environment.weekday, day: Math.round(Date.parse(environment.date) / 86_400_000) });

/** Look round (px, pz) again. */
export function refresh(px: number, pz: number) {
    nearby.length = 0;
    if (OFF) return;
    const w = now();
    for (const id of byTile.keys()) if (!tileData.has(id)) byTile.delete(id);
    for (const [id, t] of tileData) {
        const b = t.bounds;
        if (px < b.minX - VIEW || px > b.maxX + VIEW || pz < b.minZ - VIEW || pz > b.maxZ + VIEW) continue;
        let stalls = byTile.get(id);
        if (!stalls) byTile.set(id, (stalls = stallsOf((streetData.get(id)?.bays ?? []).filter((r) => !beforeGarage(r)))));
        // (those before garages come with the tile as it is made: a car stands there only if its drive does)
        for (const l of [stalls, garageCars.get(id), gardenCars.get(id)]) for (const s of l ?? []) {
            const d2 = (s.x - px) ** 2 + (s.z - pz) ** 2;
            if (d2 > VIEW * VIEW) { shown.delete(s); continue; }
            let kind = s.car ?? shown.get(s);
            if (kind === undefined || (s.car === undefined && d2 > UNSEEN * UNSEEN)) shown.set(s, (kind = carIn(s, w)));
            if (kind < 0) continue;
            let m = poses.get(s) ?? null;
            if (!m) { m = pose(s); if (!m) continue; poses.set(s, m); }
            nearby.push({ x: s.x, z: s.z, kind, m, d2, stall: s });
        }
    }
    nearby.sort((a, b) => a.d2 - b.d2);
    if (nearby.length > MOST) nearby.length = MOST;
}

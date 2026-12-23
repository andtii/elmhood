// A silhouette as seen from the eye mirrored across the lake. One row
// around the compass, updated only near a boat or jetty. No scene render.
import { DataTexture, LinearFilter, RepeatWrapping } from 'three';

export const DIRECTIONS = 1024;
type Point = { x: number; z: number; level: number };
type Hull = { x: number; y: number; z: number; yaw: number };
type Boat = { frame: Hull; w: number; l: number };
const objects: (readonly Point[])[] = [], boats: Boat[] = [];
function track<T>(items: T[], item: T) {
    items.push(item);
    return () => {
        const i = items.indexOf(item);
        if (i !== -1) items.splice(i, 1);
    };
}
export function reflectPosts(posts: readonly Point[]) {
    return track(objects, posts);
}
export function reflectBoat(frame: Hull, w: number, l: number) {
    return track(boats, { frame, w, l });
}

/** Angular extent of a vertical strip, in the same coordinates as the
 * reflected ray in the fragment shader. Across north it wraps. */
export function project(data: Uint8Array, x: number, z: number, height: number, radius: number, top: number, tint: number) {
    const distance = Math.hypot(x, z);
    if (distance > 95 || distance < radius || height < 0) return;
    const k = DIRECTIONS / (2 * Math.PI);
    const mid = Math.atan2(z, x) * k, span = Math.max(0.55, Math.atan2(radius, distance) * k);
    const lo = Math.round(255 * height / Math.hypot(height, distance));
    const hi = Math.round(255 * (height + top) / Math.hypot(height + top, distance));
    for (let i = Math.ceil(mid - span); i <= mid + span; i++) {
        const j = (i & (DIRECTIONS - 1)) * 4;
        if (hi < data[j + 1]!) continue;
        data[j] = lo;
        data[j + 1] = hi;
        data[j + 2] = tint;
    }
}

const bands = new Uint8Array(DIRECTIONS * 4);
const texture = new DataTexture(bands, DIRECTIONS, 1);
texture.magFilter = texture.minFilter = LinearFilter;
texture.wrapS = RepeatWrapping;
texture.needsUpdate = true;
export const silhouettes = { value: texture };
export const reflecting = { value: 0 };

export function updateReflections(x: number, y: number, z: number) {
    let visible = false;
    for (let k = 0; k < objects.length; k++) {
        const posts = objects[k]!;
        for (let i = 0; i < posts.length; i++) {
            const p = posts[i]!;
            if ((p.x - x) ** 2 + (p.z - z) ** 2 > 55 ** 2) continue;
            if (!visible) { bands.fill(0); visible = true; }
            project(bands, p.x - x, p.z - z, y - p.level, 0.095, 0.45, 80);
        }
    }
    for (let k = 0; k < boats.length; k++) {
        const boat = boats[k]!;
        const f = boat.frame;
        if ((f.x - x) ** 2 + (f.z - z) ** 2 > 90 ** 2) continue;
        if (!visible) { bands.fill(0); visible = true; }
        const s = Math.sin(f.yaw), c = Math.cos(f.yaw);
        for (let i = -6; i <= 6; i++) {
            const a = i / 6 * (boat.l - boat.w);
            project(bands, f.x + a * s - x, f.z + a * c - z, y - f.y, boat.w, 0.75, 120);
            if (i < -2) project(bands, f.x + a * s - x, f.z + a * c - z, y - f.y, boat.w * 0.64, 2.6, 190);
        }
    }
    reflecting.value = visible ? 1 : 0;
    if (visible) texture.needsUpdate = true;
}

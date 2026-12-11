// Where the phone is and which way its camera points. Plain values, read when a photo is taken.
import { cameraDirection, lonLatToWorld, type PhotoPose } from '@elmhood/protocol';
import grid from '../../../../town/grid.json';

/** Compasses point at magnetic north, which is this far east of the map's in Älmhult (2026). */
const DECLINATION = 5.3;
/** A direction older than this says nothing about a photo taken now. */
const FRESH_MS = 20_000;
/** Nor does a position older than this. A phone lying still may say nothing new for a while, so a
 *  younger one counts, but after a few seconds for less and less: somebody may be walking. */
const PLACE_MS = 120_000, STILL_MS = 10_000, WALK = 1.2;

const now = { x: 0, z: 0, acc: 0, fixAt: -1e9, bearing: null as number | null, pitch: 0, turnAt: -1e9 };

/** What is known at this moment; fields that aren't known are left out. */
export function poseNow(): PhotoPose {
    const t = performance.now(), p: PhotoPose = {};
    const age = t - now.fixAt;
    if (age < PLACE_MS) { p.x = now.x; p.z = now.z; p.acc = now.acc + Math.max(0, age - STILL_MS) / 1000 * WALK; }
    if (t - now.turnAt < FRESH_MS) { p.pitch = now.pitch; if (now.bearing !== null) p.bearing = now.bearing; }
    return p;
}

/** Follows the phone's position; `changed` is called with every new one. Asks for permission. */
export function followPlace(changed: () => void, failed: (why: string) => void) {
    if (!navigator.geolocation) { failed('Telefonen säger inte var den är.'); return; }
    navigator.geolocation.watchPosition((g) => {
        [now.x, now.z] = lonLatToWorld(grid.origin, g.coords.longitude, g.coords.latitude);
        now.acc = g.coords.accuracy;
        now.fixAt = performance.now();
        changed();
    }, (e) => {
        // no news within the time limit, but we know where we are
        if (e.code === e.TIMEOUT && performance.now() - now.fixAt < PLACE_MS) return;
        failed(e.code === e.PERMISSION_DENIED ? 'Sidan får inte veta var du är. Tryck på kartan i stället.' : SEEKING);
    },
    { enableHighAccuracy: true, maximumAge: 2000, timeout: 20_000 });
}

/** What is said until there is a position. */
export const SEEKING = 'Söker din position…';

let turning = false;
/** Follows the compass. Call it from a tap: an iPhone asks for permission, and only then. */
export async function followCompass(changed: () => void): Promise<void> {
    if (typeof DeviceOrientationEvent === 'undefined') return;
    // whatever the answer is (an iPhone's is 'granted' or 'denied', Chrome's may be 'prompt' and it
    // works anyway): a phone that won't tell just never sends an event
    const ask = (DeviceOrientationEvent as unknown as { requestPermission?: () => Promise<string> }).requestPermission;
    try { await ask?.call(DeviceOrientationEvent); } catch { /* not from a tap */ }
    if (turning) return;
    turning = true;
    const on = (e: DeviceOrientationEvent & { webkitCompassHeading?: number }) => {
        if (e.beta === null || e.gamma === null) return;
        const d = cameraDirection(e.alpha ?? 0, e.beta, e.gamma);
        // an iPhone's alpha counts from wherever it was; its own compass reading says where it points
        const iphone = e.webkitCompassHeading;
        const magnetic = iphone !== undefined ? (iphone >= 0 ? iphone : null) : e.absolute ? d.bearing : null;
        now.pitch = Math.round(d.pitch);
        now.bearing = magnetic === null || d.bearing === null ? null : Math.round((magnetic + DECLINATION) % 360);
        now.turnAt = performance.now();
        changed();
    };
    // Android's plain `deviceorientation` counts from anywhere; the absolute one from north
    window.addEventListener('ondeviceorientationabsolute' in window ? 'deviceorientationabsolute' : 'deviceorientation', on as EventListener);
}

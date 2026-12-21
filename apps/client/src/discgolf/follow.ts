// Follow only my throw. Cut back to the walking camera after the landing
// instead of flying backwards through the course.
import type { PerspectiveCamera } from 'three';
import { towards } from '../rideview/orbit.ts';
import { cameraWay } from '../world/ground/groundRay.ts';
import { heightAt } from '../world/terrain.ts';
import { DiscChase } from './chase.ts';
import { golf } from './store.ts';
import { local } from './throw.ts';

const chase = new DiscChase();
let reach = 0;

export function followDisc(cam: PerspectiveCamera, dt: number, aiming: boolean, walking: boolean) {
    const active = chase.update(local.disc, dt, aiming, walking);
    if (golf.landingView !== (active && !golf.flying)) golf.landingView = active && !golf.flying;
    if (!active) { reach = 0; return; }
    const { target, offset } = chase;
    const distance = offset.length();
    offset.multiplyScalar(1 / distance);
    // The basket's own collider surrounds a disc in the chains.
    const free = chase.inBasket
        ? Infinity : cameraWay(target, offset, distance + 1, true);
    reach = towards(reach || distance, distance, free, dt);
    cam.position.copy(target).addScaledVector(offset, reach);
    const ground = heightAt(cam.position.x, cam.position.z);
    if (ground != null) cam.position.y = Math.max(cam.position.y, ground + 0.5);
    cam.lookAt(target);
    // Leave room above the disc to read the fairway ahead.
    cam.rotateX(chase.pitch);
    return target;
}

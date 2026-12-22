// Shadows are drawn round the player only (sky/Sky.tsx): of many things in one mesh, those farther off throw none, and
// needn't be gone through for them.
import type { InstancedMesh, Mesh } from 'three';

/** The shadow map reaches this far (m) each way from the player, across the light. */
export const MAP_REACH = 70;

/** Farther from the camera than this (m) nothing throws a shadow that is drawn. */
export const THROWS = 110;

/** Only the first `n()` of the mesh's things throw a shadow: put the nearest first. */
export function firstThrow(mesh: InstancedMesh, n: () => number) {
    let all = 0;
    mesh.onBeforeShadow = () => { all = mesh.count; mesh.count = Math.min(all, n()); };
    mesh.onAfterShadow = () => { mesh.count = all; };
}

/** Only the first `n()` of the mesh's indices drawn throw a shadow. */
export function firstThrowRange(mesh: Mesh, n: () => number) {
    let all = 0;
    const range = mesh.geometry.drawRange;
    mesh.onBeforeShadow = () => { all = range.count; range.count = Math.min(all, n()); };
    mesh.onAfterShadow = () => { range.count = all; };
}

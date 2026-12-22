// After each step Rapier goes through every body and every collider there is, out of WebAssembly and back for each, to find
// what a torn or cut soft body may have made. The game has no soft bodies, and whatever it makes or takes away itself is
// known to the world at once: so in ours that does nothing. (Rapier 0.21: World.step ends with mapNewSoftBodies.)
import type RAPIER from '@dimforge/rapier3d-compat';

export function noSoftBodies(world: RAPIER.World) { world.mapNewSoftBodies = () => {}; }

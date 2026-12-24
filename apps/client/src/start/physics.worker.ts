// The physics engine's first step, beside the page (warm.ts). Only in a built client: there vite.config.ts has the engine
// take its WebAssembly from `physics()`.
import RAPIER from '@dimforge/rapier3d-compat';

const here = self as unknown as { physics(): Response; onmessage(e: MessageEvent<ArrayBuffer>): void };
here.onmessage = async ({ data }) => {
    here.physics = () => new Response(data, { headers: { 'content-type': 'application/wasm' } });
    await RAPIER.init();
    // (kept: what has been compiled goes with the last engine that has it)
    const world = new RAPIER.World({ x: 0, y: -9.81, z: 0 });
    // something lying on something, so that what touching takes is compiled too
    world.createCollider(RAPIER.ColliderDesc.trimesh(new Float32Array([-9, 0, -9, 9, 0, -9, 0, 0, 9]), new Uint32Array([0, 2, 1])));
    world.createCollider(RAPIER.ColliderDesc.ball(0.2), world.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setTranslation(0, 0.19, 0)));
    for (let i = 0; i < 2; i++) world.step();
};

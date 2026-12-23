// A portal in the town with a game behind it (Paradisfjället's, the flying game's): where one is offered it and where
// walking in takes one through, when it is drawn, and the town at rest while the game is open. Its looks are its own.
import type { useThree } from '@sigx/three';
import { me } from '../state.ts';
import { heightAt } from '../world/terrain.ts';
import type { PortalPlace } from './place.ts';

/** Drawn from this near (m), and dropped beyond that. */
const NEAR = 450, DROP = 520;

/** Looks twice a second whether one is near enough to the portal at `at` for it to be drawn: `make` is told the ground's
 *  height there. `made`: it is drawn, or being made. */
export function whenNear(at: Pick<PortalPlace, 'x' | 'z'>, o: { made: () => boolean; make: (ground: number) => void; drop: () => void }) {
    let wait = 0;
    return {
        tick(dt: number) {
            wait -= dt; if (wait > 0) return; wait = 0.5;
            const d = Math.hypot(at.x - me.position.x, at.z - me.position.z);
            if (d > DROP) o.drop(); else if (!o.made() && d < NEAR) { const g = heightAt(at.x, at.z); if (g != null) o.make(g); }
        },
        /** It couldn't be made: not again for so many seconds. */
        later(s: number) { wait = s; },
    };
}

/** The town's picture isn't drawn at all until the returned function is called: the game needs the graphics card. */
export function townRests(three: ReturnType<typeof useThree>): () => void {
    const gl = three.gl!, render = gl.render;
    const still: typeof render = (scene, camera) => { if (scene !== three.scene) render.call(gl, scene, camera); };
    gl.render = still;
    return () => { if (gl.render === still) gl.render = render; };
}

// The mountain's models (models/*.glb, made with Sculta from models/src), fetched when one goes in.
import { BufferAttribute, Matrix4, type Group, type Mesh } from 'three';
import type { Landmark } from '../world/landmark.ts';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

const URLS = {
    rider: new URL('./models/rider.glb', import.meta.url).href, gear: new URL('./models/gear.glb', import.meta.url).href,
    trees: new URL('./models/trees.glb', import.meta.url).href, rocks: new URL('./models/rocks.glb', import.meta.url).href, things: new URL('./models/things.glb', import.meta.url).href,
    beasts: new URL('./models/beasts.glb', import.meta.url).href, alp: new URL('./models/alp.glb', import.meta.url).href,
};
export type Models = Record<keyof typeof URLS, Group> & { /** Vattentornet, as it stands in the town's own tile */ tower: Landmark };

/** The files hold places as small whole numbers with a scale beside them (models/pack.ts): made into metres
 *  again, so a part can be used by its points alone, wherever it is put. */
function inMetres(g: Group): Group {
    const done = new Set<unknown>(), one = new Matrix4();
    g.traverse((o) => {
        const m = o as Mesh; if (!m.isMesh) return;
        const p = m.geometry.getAttribute('position') as BufferAttribute, a = new Float32Array(p.count * 3);
        if (!done.has(m.geometry)) { done.add(m.geometry); for (let i = 0; i < p.count; i++) { a[i * 3] = p.getX(i); a[i * 3 + 1] = p.getY(i); a[i * 3 + 2] = p.getZ(i); } m.geometry.setAttribute('position', new BufferAttribute(a, 3)); m.geometry.applyMatrix4(m.matrix); m.geometry.computeBoundingBox(); m.geometry.computeBoundingSphere(); }
        one.decompose(m.position, m.quaternion, m.scale); m.updateMatrix();
    });
    g.updateMatrixWorld(true); return g;
}

export async function loadModels(say: (part: number) => void): Promise<Models> {
    const l = new GLTFLoader(), names = Object.keys(URLS) as (keyof typeof URLS)[]; let n = 0;
    const tower = import('../../../../town/tiles/+2_-1/landmark.ts');
    const all = await Promise.all(names.map(async (k) => { const g = (await l.loadAsync(URLS[k])).scene; g.updateMatrixWorld(true); inMetres(g); say(++n / names.length); return [k, g] as const; }));
    const got = Object.fromEntries(all) as Record<keyof typeof URLS, Group>;
    return { ...got, tower: (await tower).landmark } as Models;
}

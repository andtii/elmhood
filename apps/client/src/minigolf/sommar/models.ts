// The summer course's models (models/*.glb, made with Sculta from models/src), fetched when one goes in.
import { BufferAttribute, type BufferGeometry, type Group, Mesh, type MeshStandardMaterial } from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const URLS = {
    train: new URL('./models/train.glb', import.meta.url).href, plants: new URL('./models/plants.glb', import.meta.url).href,
    things: new URL('./models/things.glb', import.meta.url).href, rocks: new URL('./models/rocks.glb', import.meta.url).href, tower: new URL('./models/tower.glb', import.meta.url).href,
    moose: new URL('./models/moose.glb', import.meta.url).href, volcano: new URL('./models/volcano.glb', import.meta.url).href, mill: new URL('./models/mill.glb', import.meta.url).href, lake: new URL('./models/lake.glb', import.meta.url).href, garden: new URL('./models/garden.glb', import.meta.url).href, stadium: new URL('./models/stadium.glb', import.meta.url).href, store: new URL('./models/store.glb', import.meta.url).href,
};
export type Models = Record<keyof typeof URLS, Group>;

export async function loadModels(say: (part: number) => void): Promise<Models> {
    const l = new GLTFLoader(), names = Object.keys(URLS) as (keyof typeof URLS)[]; let n = 0;
    return Object.fromEntries(await Promise.all(names.map(async (k) => { const g = (await l.loadAsync(URLS[k])).scene; g.updateMatrixWorld(true); say(++n / names.length); return [k, g] as const; }))) as Models;
}

/** The meshes whose names begin with one of `names`. */
export function pieces(g: Group, ...names: string[]): Mesh[] {
    const out: Mesh[] = [];
    g.traverse((o) => { if (o instanceof Mesh && names.some((n) => o.name.startsWith(n))) out.push(o); });
    if (!out.length) throw new Error(`no model called ${names.join(', ')}`);
    return out;
}
/** Parts of a model as one geometry, each with its own colour, roughness and metal at its corners (`color`, `finish`:
 *  roughness, metalness, glow), so that a whole model is drawn in one go. */
export function oneMesh(g: Group, ...names: string[]): BufferGeometry {
    const all = pieces(g, ...names).map((m) => {
        const geo = m.geometry.clone(), mat = m.material as MeshStandardMaterial, n = geo.getAttribute('position').count;
        // out of the packed numbers, and to where the part sits
        for (const k of ['position', 'normal']) { const a = geo.getAttribute(k), f = new Float32Array(n * 3); for (let i = 0; i < n; i++) { f[i * 3] = a.getX(i); f[i * 3 + 1] = a.getY(i); f[i * 3 + 2] = a.getZ(i); } geo.setAttribute(k, new BufferAttribute(f, 3)); }
        geo.applyMatrix4(m.matrixWorld);
        const lit = Math.max(mat.emissive.r, mat.emissive.g, mat.emissive.b) ; /* faint: a part that's to be warm in the shade */ const glow = lit > 0.3 ? 1 : lit > 0.01 ? lit : 0, col = new Float32Array(n * 3), fin = new Float32Array(n * 3);
        // a little lighter than Sculta's own: out here all of it stands in strong sun beside bright sand
        const c = [mat.color.r, mat.color.g, mat.color.b].map((v) => v ** 0.74);
        for (let i = 0; i < n; i++) { col.set(c, i * 3); fin.set([mat.roughness, mat.metalness, glow], i * 3); }
        geo.setAttribute('color', new BufferAttribute(col, 3)); geo.setAttribute('finish', new BufferAttribute(fin, 3));
        for (const k of Object.keys(geo.attributes)) if (!['position', 'normal', 'color', 'finish'].includes(k)) geo.deleteAttribute(k);
        return geo;
    });
    const one = all.length === 1 ? all[0]! : mergeGeometries(all);
    if (!one) throw new Error(`could not join ${names.join(', ')}`);
    return one;
}

// What people have built on the mountain: Vattentornet half way down (the town's own model of it: its
// tile's landmark.ts), OakValley Ski resort at the foot with its train (models/src/alp.sculta), and the
// signs that show the way there.
import { BufferAttribute, Group, InstancedMesh, Matrix4, Mesh, Quaternion, Vector3, type BufferGeometry, type MeshStandardMaterial, type Object3D, type ShaderMaterial } from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Landmark } from '../../world/landmark.ts';
import { HOUSES, LAMPS, TRACK_Z, TRAIN, type World } from '../features.ts';
import { forestX, heightAt, pisteX, PISTE_HALF, ravineX, TOWER_AT, TOWN } from '../terrain.ts';
import { MAST } from './evening.ts';
import { board, lit } from './sign.ts';
import { asMade, thing } from './things.ts';

const meshes = (o: Object3D) => { const l: Mesh[] = []; o.traverse((k) => { if ((k as Mesh).isMesh) l.push(k as Mesh); }); return l; };

export function makeTown(w: World, alp: Group, things: Group, tower: Landmark): { root: Group; dispose(): void } {
    const root = new Group(), made: { dispose(): void }[] = [];
    const walls = thing({ painted: true, rough: 0.75, snow: 0.75 }), sheet = thing({ painted: true, rough: 0.35, snow: 0.3 }), timber = thing({ painted: true, rough: 0.85, snow: 0.45 }), white = thing({ color: '#e6edf7', rough: 0.8, kind: 4 }), warm = thing({ color: '#2a1a0e', rough: 0.12, glow: '#8a5426' }), pane = thing({ color: '#0d1318', rough: 0.12, evening: '#ffcf94' }); made.push(walls, sheet, timber, white, warm, pane);
    // a house's parts in one: what is painted with its colour in its corners, the snow on it, the lit windows
    const Y = new Vector3(0, 1, 0), one = new Vector3(1, 1, 1), spot = (x: number, y: number, z: number, yaw: number) => new Matrix4().compose(new Vector3(x, y, z), new Quaternion().setFromAxisAngle(Y, yaw), one);
    const stand = (name: string, paint: ShaderMaterial, at: Matrix4[]) => {
        const kinds: [BufferGeometry[], ShaderMaterial][] = [[[], paint], [[], white], [[], warm], [[], pane]];
        for (const m of meshes(alp)) {
            const part = m.name.startsWith(name) ? m.name.slice(name.length) : ''; if (!part) continue;
            const g = m.geometry.clone(), kind = part === 'Snow' ? 1 : part === 'Glass' && (name === 'train' || name === 'kapell') ? 3 : part === 'Glow' || part === 'Glass' ? 2 : 0;
            if (!kind) { const c = (m.material as MeshStandardMaterial).color, a = new Float32Array(g.getAttribute('position').count * 3); for (let i = 0; i < a.length; i += 3) c.toArray(a, i); g.setAttribute('color', new BufferAttribute(a, 3)); }
            kinds[kind]![0].push(g);
        }
        for (const [l, mat] of kinds) if (l.length) { const g = mergeGeometries(l), m = new InstancedMesh(g, mat, at.length); for (const k of l) k.dispose(); at.forEach((a, i) => m.setMatrixAt(i, a)); m.computeBoundingSphere(); root.add(m); made.push(g, m); }
    };
    for (const name of new Set(HOUSES.map((h) => h.name))) stand(name, timber, HOUSES.filter((h) => h.name === name).map((h) => spot(h.x, TOWN.y, h.z, h.yaw)));
    stand('train', sheet, Array.from({ length: TRAIN.cars }, (_, i) => spot(TRAIN.x0 + TRAIN.len * (i + 0.5), TOWN.y + 0.05, TRACK_Z, 0)));
    stand('lykta', sheet, [...LAMPS.map((l) => spot(l.x, TOWN.y, l.z, 0)), ...w.masts.map((p) => spot(p.x, p.y - 0.1, p.z, 0).scale(new Vector3(MAST, MAST, MAST)))]);
    stand('parasol', timber, HOUSES.filter((h) => h.name === 'lodge').flatMap((h) => [-7.6, -3.8, 3.8, 7.6].map((x) => spot(h.x, TOWN.y, h.z, h.yaw).multiply(new Matrix4().makeTranslation(x, 0.43, 6.7)))));

    // the tower stands at its place in the town: moved here whole
    const b = tower.build(), at = new Group(); made.push(b);
    for (const m of meshes(b.object)) { const map = (m.material as MeshStandardMaterial).map; let mat = walls; if (map) { mat = lit(map); made.push(mat); } at.add(new Mesh(m.geometry, mat)); }
    at.position.set(TOWER_AT.x - tower.x, heightAt(w.field.h, TOWER_AT.x, TOWER_AT.z) - tower.y, TOWER_AT.z - tower.z); root.add(at);

    // signs: which way the other runs go, and the village's own
    const post = things.getObjectByName('post') as Mesh, grey = asMade(post.material as MeshStandardMaterial, { snow: 0.5 }); made.push(grey);
    const sign = (x: number, z: number, back: string, ink: string, a: string, c: string) => {
        const g = new Group(), p = board(2.9, 0.92, back, ink, c ? [{ text: a, size: 0.34, weight: 800, y: 0.37 }, { text: c, size: 0.19, y: 0.73 }] : [{ text: a, size: 0.5, weight: 800, y: 0.54 }], made);
        p.position.set(0, 1.85, 0.034); g.add(new Mesh(post.geometry, grey), p); g.position.set(x, heightAt(w.field.h, x, z), z); g.rotation.y = Math.PI; root.add(g);
    };
    const E = PISTE_HALF + 3.5, BROWN = '#5a3a22', CREAM = '#f6efdc';
    sign(pisteX(232) - E, 232, BROWN, CREAM, 'Edelweissravinen →', 'orörd snö, höga kanter');
    sign(pisteX(318) + E, 318, BROWN, CREAM, '← Gemsleden', 'genom skogen');
    sign(pisteX(1060) + E, 1060, BROWN, CREAM, 'Vattentornet', 'rakt fram');
    sign(pisteX(1320) - E, 1320, BROWN, CREAM, 'Snöparken', 'fem hopp i rad');
    sign(forestX(620) + 13, 620, BROWN, CREAM, 'Gemsleden', 'björnar kan förekomma');
    sign(ravineX(590) - 13, 590, BROWN, CREAM, 'Edelweissravinen', 'björnar kan förekomma');
    sign(pisteX(1985) - E, 1985, BROWN, CREAM, 'OakValley', 'Ski resort');
    return { root, dispose() { for (const m of made) m.dispose(); } };
}

// The disc golf courses in the world (courses.ts): their tees, hole signs, baskets, map boards and
// the lamps along their paths, made a tile at a time as the tiles come, and let go with them, so a
// course of any size costs only what is near. A tile's part is one mesh, one collider, one mesh of
// signs and the night's glow; a map board's face is drawn again when more of the tiles it shows
// have loaded. Away from every course it looks at a few numbers twice a second. Mounted inside
// <Physics>.
import { component } from 'sigx';
import { useThree } from '@sigx/three';
import { DoubleSide, Group, Mesh, MeshStandardMaterial, type PerspectiveCamera } from 'three';
import { useRapier } from '@sigx/three-rapier';
import { discBaskets, MeshBuilder, type GenTile } from '@elmhood/town-kit';
import { parseTileId, sampleGrid, tileBounds } from '@elmhood/protocol';
import { solidMesh } from '../../physics/solidMesh.ts';
import { useTimedFrame } from '../../meter/timing.ts';
import { dropCollider } from '../../physics/dropCollider.ts';
import { solidLater } from '../../physics/later.ts';
import { me } from '../../state.ts';
import { drawnBoards } from '../../world/drawnBoards.ts';
import { fitDetail } from '../../world/lod.ts';
import { genTileAt } from '../../world/terrain.ts';
import { addAround, nothingAround, type Around } from './around.ts';
import { COURSES, LIT, tileAt, windowTiles, type Course } from './courses.ts';
import { addCourse, mapBoard, type Parts } from './ground.ts';
import { night, nightLayer, pathLamps } from './night.ts';

/** Farther than this (m) from every course nothing of them is there. */
const FAR = 900;

type Piece = { tile: GenTile; group: Group; drop(): void; maps: { course: Course; tiles: number; repaint(): void }[] };

/** The courses' tiles, with those courses whose map shows each. */
const TILES = new Map<string, Course[]>();
for (const c of COURSES) for (const id of windowTiles(c)) TILES.set(id, [...TILES.get(id) ?? [], c]);
const SPOTS = [...TILES.keys()].map((id) => {
    const { tx, ty } = parseTileId(id), b = tileBounds(tx, ty);
    return { id, x: (b.minX + b.maxX) / 2, z: (b.minZ + b.maxZ) / 2, box: b };
});

export const Courses = component((ctx) => {
    const root = new Group(), rapier = useRapier(), three = useThree();
    root.name = 'discgolf-courses';
    const solidMat = new MeshStandardMaterial({ vertexColors: true, roughness: 0.8, side: DoubleSide });
    const pieces = new Map<string, Piece>();
    /** what each course's map and signs show of the tiles loaded so far */
    const around = new Map<Course, Around>(COURSES.map((c) => [c, nothingAround()]));

    const make = (spot: (typeof SPOTS)[number], tile: GenTile): Piece => {
        const h = (x: number, z: number) => sampleGrid(tile.terrain[0]!, x, z);
        const key = `discgolf ${spot.id}`, group = new Group(), frees: (() => void)[] = [], maps: Piece['maps'] = [];
        const p: Parts = { solid: new MeshBuilder(), walk: new MeshBuilder(), boards: [], lit: night(), baskets: [] };
        for (const c of TILES.get(spot.id)!) {
            addCourse(c, spot.id, h, around.get(c)!, p);
            if (tileAt(c.at) !== spot.id) continue;
            const a = around.get(c)!, face = drawnBoards([mapBoard(c, h, a)], true);
            if (!face) continue;
            group.add(face.mesh);
            frees.push(face.dispose);
            maps.push({ course: c, tiles: a.tiles.size, repaint: face.repaint });
        }
        pathLamps(tile, LIT, COURSES, h, p.solid, p.walk, p.lit);
        const col = p.walk.trimesh(), world = rapier.world!, R = rapier.rapier!;
        if (col.indices.length) {
            const handles: number[] = [];
            solidLater.make(key, spot.box, () => { handles.push(solidMesh(world, R, col)); });
            frees.push(() => { solidLater.cancel(key); for (const i of handles) dropCollider(rapier.world, i); });
            const solid = new Mesh(p.solid.geometry(), solidMat), signs = drawnBoards(p.boards, true), dark = nightLayer(key, p.lit);
            solid.castShadow = solid.receiveShadow = true;
            group.add(solid, ...dark.objects);
            frees.push(() => solid.geometry.dispose(), dark.dispose);
            if (signs) { group.add(signs.mesh); frees.push(signs.dispose); }
            frees.push(discBaskets.add(p.baskets));
        }
        root.add(group);
        return { tile, group, maps, drop() { group.removeFromParent(); for (const f of frees) f(); } };
    };

    let lookIn = 0;
    useTimedFrame('discgolfbanor', (_s, dt) => {
        lookIn -= dt;
        if (lookIn > 0) return;
        lookIn = 0.5;
        const { x, z } = me.position, near = SPOTS.some((s) => Math.hypot(s.x - x, s.z - z) < FAR);
        if (!near && !pieces.size) return;
        let made = false;
        for (const s of SPOTS) {
            const t = near ? genTileAt(s.x, s.z) : undefined, have = pieces.get(s.id);
            if (have && have.tile !== t) { have.drop(); pieces.delete(s.id); }
            // one a look: its signs are painted, some ms
            if (!t || made || pieces.has(s.id) || !rapier.rapier || !rapier.world) continue;
            for (const c of TILES.get(s.id)!) addAround(around.get(c)!, t);
            pieces.set(s.id, make(s, t));
            made = true;
        }
        if (!made) for (const p of pieces.values()) for (const m of p.maps) {
            const n = around.get(m.course)!.tiles.size;
            if (n !== m.tiles) { m.tiles = n; m.repaint(); }
        }
        fitDetail(root, three.camera as unknown as PerspectiveCamera, three.gl!.domElement!.height);
    });

    ctx.onUnmounted(() => { for (const p of pieces.values()) p.drop(); pieces.clear(); solidMat.dispose(); });
    return () => <primitive object={root} />;
});

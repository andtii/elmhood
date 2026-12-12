// The arcade (AGENTS.md "Arcade"): the machines tiles declare (town/tiles/<id>/arcade.ts), drawn
// when their tile has loaded: cabinets, pinball tables, air hockey, racing seats and skee-ball
// lanes in one body mesh and one glowing mesh, every screen from one texture (atlas.ts) that runs
// the games' attract loops while the player is near, and one collider. Walk up to a machine and
// X (or a tap) plays it full screen (ArcadeHud.tsx).
import { component } from 'sigx';
import { Collider } from '@sigx/three-rapier';
import { BufferGeometry, Float32BufferAttribute, Group, Mesh, MeshBasicMaterial, MeshStandardMaterial } from 'three';
import { MeshBuilder, type GenTile } from '@elmhood/town-kit';
import { useTimedFrame } from '../meter/timing.ts';
import { me } from '../state.ts';
import { tileData } from '../world/tileIndex.ts';
import { addLamps, removeLamps } from '../sky/lamps.ts';
import { Atlas, type Cell } from './atlas.ts';
import { buildMachine, solidOf, type ScreenQuad } from './cabinet.ts';
import { machineInReach } from './reach.ts';
import { arcadePress, arcadeUi } from './store.ts';
import type { Arcade as Hall, ArcadeModule } from './types.ts';

const modules = import.meta.glob<ArcadeModule['arcade']>('../../../../town/tiles/*/arcade.ts', { import: 'arcade', eager: true });
/** Each tile's arcade maker, by tile id. */
export const arcadesByTile = new Map<string, ArcadeModule['arcade']>();
for (const [p, f] of Object.entries(modules)) arcadesByTile.set(p.match(/tiles\/([^/]+)\/arcade\.ts$/)?.[1] ?? '', f);

/** Screens: two triangles per rectangle, their UVs in the atlas. */
function screenGeometry(list: { corners: ScreenQuad['corners']; cell: Cell }[]) {
    const pos: number[] = [], uv: number[] = [];
    for (const { corners: [a, b, c, d], cell: k } of list) {
        pos.push(...a, ...b, ...c, ...a, ...c, ...d);
        uv.push(k.u0, k.v0, k.u1, k.v0, k.u1, k.v1, k.u0, k.v0, k.u1, k.v1, k.u0, k.v1);
    }
    const g = new BufferGeometry();
    g.setAttribute('position', new Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new Float32BufferAttribute(uv, 2));
    g.computeVertexNormals();
    g.computeBoundingSphere();
    return g;
}

type Built = { id: string; hall: Hall; atlas: Atlas };

export const Arcade = component((ctx) => {
    const st = ctx.signal({ v: 0 });
    const root = new Group();
    root.name = 'arcade';
    const body = new MeshStandardMaterial({ vertexColors: true, roughness: 0.55, metalness: 0.1 });
    const glow = new MeshBasicMaterial({ vertexColors: true, toneMapped: false });
    const geos: BufferGeometry[] = [];
    const cols: { vertices: Float32Array; indices: Uint32Array }[] = [];
    const seen = new Set<string>();
    const built: Built[] = [];

    function build(tileId: string, hall: Hall) {
        const m = new MeshBuilder(), g = new MeshBuilder(), solid = new MeshBuilder();
        const quads: ScreenQuad[] = [];
        for (const mc of hall.machines) { quads.push(...buildMachine(m, g, mc)); solidOf(solid, mc); }
        const atlas = new Atlas(hall.machines.map((mc) => mc.game).concat(hall.screens.map((s) => s.show).filter((s) => s !== 'scores')), hall.screens.map((s) => s.show));
        atlas.update(0.5);
        const list: { corners: ScreenQuad['corners']; cell: Cell }[] = [];
        for (const q of quads) { const cell = atlas.cellOf(q.game); if (cell) list.push({ corners: q.corners, cell }); }
        for (const s of hall.screens) {
            const cell = atlas.wideOf(s.show);
            if (!cell) continue;
            const r = [s.rx * s.w, 0, s.rz * s.w] as const;
            list.push({ cell, corners: [[s.x, s.y, s.z], [s.x + r[0], s.y, s.z + r[2]], [s.x + r[0], s.y + s.h, s.z + r[2]], [s.x, s.y + s.h, s.z]] });
        }
        cols.push(solid.trimesh());
        const bodyGeo = m.geometry(), glowGeo = g.geometry(), scrGeo = screenGeometry(list);
        geos.push(bodyGeo, glowGeo, scrGeo);
        const mesh = new Mesh(bodyGeo, body);
        mesh.castShadow = true; mesh.receiveShadow = true;
        const scr = new Mesh(scrGeo, new MeshBasicMaterial({ map: atlas.texture, toneMapped: false }));
        root.add(mesh, new Mesh(glowGeo, glow), scr);
        // the glow of the screens on the floor in front of the machines, at night
        addLamps(`arcade-${tileId}`, hall.machines.filter((_, i) => i % 2 === 0).map((mc) => ({ x: mc.x + mc.fx * 0.8, z: mc.z + mc.fz * 0.8, y: mc.y + 2.2, r: 4.5, k: 0.5 })));
        built.push({ id: tileId, hall, atlas });
        st.v++;
    }

    if (import.meta.env.DEV) (window as unknown as { __arcade: unknown }).__arcade = { ui: arcadeUi, built, atlas: () => built[0]?.atlas.canvas.toDataURL() };

    let lookIn = 0, drawIn = 0;
    useTimedFrame('arcade', (_, dt) => {
        for (const [id, fn] of arcadesByTile) {
            if (seen.has(id) || !tileData.has(id)) continue;
            seen.add(id);
            const h = fn(tileData.get(id) as GenTile);
            if (h) build(id, h);
        }
        if (!built.length) return;
        const px = me.position.x, py = me.position.y, pz = me.position.z;
        // the screens: a few times a second inside, now and then within sight, never farther
        let nearest = Infinity, here: Built | null = null;
        for (const b of built) {
            const d = Math.hypot(px - b.hall.near.x, pz - b.hall.near.z) - b.hall.near.r;
            if (d < nearest) { nearest = d; here = b; }
        }
        const inside = nearest < -b0(here);
        if (arcadeUi.inside !== inside) arcadeUi.inside = inside;
        drawIn -= dt;
        if (here && nearest < 60 && drawIn <= 0 && !arcadeUi.open) {
            const every = inside ? 1 / 8 : 0.5;
            here.atlas.update(Math.max(every, -drawIn + every));
            drawIn = every;
        }
        lookIn -= dt;
        if (lookIn <= 0) {
            lookIn = 0.12;
            const m = here && nearest < 0 && !arcadeUi.open ? machineInReach(here.hall.machines, px, py, pz, me.yaw) : null;
            const id = m?.id ?? '', game = m?.game ?? '';
            if (arcadeUi.near !== id) arcadeUi.near = id;
            if (arcadeUi.game !== game && (game || !arcadeUi.open)) arcadeUi.game = game;
        }
        if (arcadePress.pressed) {
            arcadePress.pressed = false;
            if (arcadeUi.near && arcadeUi.game) arcadeUi.open = true;
        }
    });
    /** How far inside the circle counts as inside the arcade (its walls are near its edge). */
    function b0(b: Built | null) { return b ? Math.min(10, b.hall.near.r * 0.2) : 0; }

    ctx.onUnmounted(() => {
        for (const id of seen) removeLamps(`arcade-${id}`);
        for (const b of built) b.atlas.dispose();
        geos.forEach((g) => g.dispose());
        root.traverse((o) => { if (o instanceof Mesh && o.material !== body && o.material !== glow) (o.material as MeshBasicMaterial).dispose(); });
        [body, glow].forEach((x) => x.dispose());
        arcadeUi.open = false; arcadeUi.near = '';
    });

    return () => (
        <group>
            <primitive object={root} />
            {st.v > 0 && cols.map((c) => <Collider shape="trimesh" args={[c.vertices, c.indices]} />)}
        </group>
    );
});

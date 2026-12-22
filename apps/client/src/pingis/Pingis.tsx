// The solid park table stays in town. Only a player loads the chalk court.
import { component } from 'sigx';
import { Collider } from '@sigx/three-rapier';
import { Group, Mesh, MeshStandardMaterial } from 'three';
import type { Board } from '@elmhood/protocol';
import { useTableRoom } from '../games/table/lazy.ts';
import { pingis, pingisFrame } from './session.ts';
import { buildTable } from './model.ts';
import { useTimedFrame } from '../meter/timing.ts';
import { me } from '../state.ts';
import { BOARDS } from '../games/boards.ts';
/** A table is built when the player comes within NEAR metres and let go beyond FAR. */
const NEAR = 80, FAR = 120;
type Built = { mesh: Mesh; net: Mesh; solid: { vertices: Float32Array; indices: Uint32Array } };

/** A table's solid in world metres: its own frame turned by `yaw` and moved to its place. */
function toWorld(s: { vertices: Float32Array; indices: Uint32Array }, b: Board): { vertices: Float32Array; indices: Uint32Array } {
    const t = b.table!, c = Math.cos(t.yaw), sn = Math.sin(t.yaw), v = new Float32Array(s.vertices.length);
    for (let i = 0; i < v.length; i += 3) {
        const x = s.vertices[i]!, y = s.vertices[i + 1]!, z = s.vertices[i + 2]!;
        v[i] = t.x + c * x + sn * z; v[i + 1] = t.y + y; v[i + 2] = t.z - sn * x + c * z;
    }
    return { vertices: v, indices: s.indices };
}

export const Pingis = component((ctx) => {
    const root = new Group();
    root.name = 'pingis';
    const mat = new MeshStandardMaterial({ vertexColors: true, roughness: 0.75 });
    const built = new Map<string, Built>();
    const cols = new Map<string, { vertices: Float32Array; indices: Uint32Array }>();
    const sig = ctx.signal({ v: 0 });

    const view = useTableRoom(() => import('./room.ts'), message => { pingis.viewError = message; });
    ctx.onUnmounted(() => {
        view(null);
        for (const b of built.values()) b.mesh.geometry.dispose();
    });
    useTimedFrame('pingis', (_s, dt) => {
        for (const b of BOARDS) {
            const t = b.table;
            if (!t || b.kind !== 'pingis') continue;
            const d = Math.hypot(t.x - me.position.x, t.z - me.position.z);
            const has = built.get(b.id);
            if (has) {
                if (d > FAR) {
                    root.remove(has.mesh);
                    has.mesh.geometry.dispose();
                    built.delete(b.id); cols.delete(b.id); sig.v++;
                }
                continue;
            }
            if (d > NEAR) continue;
            const bt = buildTable();
            const mesh = new Mesh(bt.geo, mat);
            mesh.castShadow = true; mesh.receiveShadow = true;
            mesh.add(bt.net);
            mesh.position.set(t.x, t.y, t.z);
            mesh.rotation.y = t.yaw;
            root.add(mesh);
            built.set(b.id, { mesh, net: bt.net, solid: bt.solid });
            cols.set(b.id, toWorld(bt.solid, b));
            sig.v++;
        }

        const live = pingisFrame(performance.now());
        const room = view(live?.board ?? null);
        if (live && room) room.update(live.frame, live.seat, dt);
    });

    return () => (
        <group>
            <primitive object={root} />
            {sig.v >= 0 && [...cols.values()].map((c) => <Collider shape="trimesh" args={[c.vertices, c.indices]} />)}
        </group>
    );
});

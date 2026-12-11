// Hand-placed things for tile +2_-1: Vattentornet, the tree before it, the park's board and the
// road sign where its drive meets Östra Esplanaden. Sources and guesses in refs.md.
import { component } from 'sigx';
import { Collider } from '@sigx/three-rapier';
import { Color, Group, Mesh, MeshStandardMaterial } from 'three';
import { LocalFrame, MeshBuilder, SignSheet, frameBox } from '@elmhood/town-kit';
import type { TileLayerProps } from '../../../apps/client/src/world/detail.ts';
import { addLamps, removeLamps } from '../../../apps/client/src/sky/lamps.ts';
import { buildTrees } from '../../../apps/client/src/world/nature/trees.ts';
import { TOWER, towerSolid, vattentornet } from './vattentornet.ts';

const WOOD = new Color('#6b5138'), TIN = new Color('#8b9194'), BOARD = new Color('#e9ebe9'), GALV = new Color('#9ba1a4');
const LAMPS = 'vattentornet';
/** Facing the street: a frame's u runs to the right for somebody who comes from it, v towards them. */
const TURN = Math.atan2(-0.361, -0.933);

export default component<TileLayerProps>((ctx) => {
    const y = ctx.props.heightAt, base = y(TOWER.x, TOWER.z);
    const m = new MeshBuilder(), solid = new MeshBuilder(), signs = new SignSheet();
    const tower = vattentornet(base, y);
    towerSolid(solid, base);
    {   // "Välkomna till Haganäsparken", under its little roof
        const f = new LocalFrame(726.2, 76.4, TURN, y(726.2, 76.4));
        for (const u of [-0.95, 0.95]) frameBox(m, f, u - 0.07, u + 0.07, -0.07, 0.07, -0.4, 2.3, WOOD);
        frameBox(m, f, -0.85, 0.85, -0.03, 0.03, 0.75, 2, BOARD);
        for (const d of [-1, 1]) {
            m.quad(f.P(-1.3, 0, 2.55), f.P(1.3, 0, 2.55), f.P(1.3, d * 0.5, 2.28), f.P(-1.3, d * 0.5, 2.28), TIN, f.N(0, d * 0.27, 0.5));
            m.quad(f.P(-1.3, 0, 2.5), f.P(1.3, 0, 2.5), f.P(1.3, d * 0.5, 2.23), f.P(-1.3, d * 0.5, 2.23), WOOD, f.N(0, 0, -1));
        }
        signs.add(f.P(-0.75, 0.04, 1.72), f.P(0.75, 0.04, 1.72), 0.2, { text: 'Välkomna till Haganäsparken', fg: '#22332a', weight: '500' });
        frameBox(solid, f, -1, 1, -0.08, 0.08, -0.4, 2.3, WOOD);
    }
    {   // the way to the school
        const f = new LocalFrame(718.6, 67.8, TURN, y(718.6, 67.8));
        for (const u of [-0.6, 0.6]) { frameBox(m, f, u - 0.03, u + 0.03, -0.03, 0.03, -0.4, 1.75, GALV); frameBox(solid, f, u - 0.05, u + 0.05, -0.05, 0.05, -0.4, 1.75, GALV); }
        frameBox(m, f, -0.9, 0.9, 0.03, 0.05, 1.3, 1.72, GALV);
        signs.add(f.P(-0.9, 0.06, 1.3), f.P(0.9, 0.06, 1.3), 0.42, { text: '◀ Haganässkolan', fg: '#17191a', bg: '#f4f5f2' });
    }
    // the tree in the middle of the slope, the broad-leaved ones on both sides of it
    const tree = buildTrees(ctx.props.tile, ([[710.6, 96.9, 0.95, 'linden'], [704, 84, 1.35, 'maple'], [699, 91, 1.2, 'linden'], [729, 92, 1.15, 'linden'], [733, 84, 1.25, 'maple'], [727.5, 101, 1.1, 'maple']] as const).map(([x, z, s, sp], i) => {
        frameBox(solid, new LocalFrame(x, z, i, y(x, z)), -0.22, 0.22, -0.22, 0.22, -0.3, 2.5, WOOD);
        return { sp, x, y: y(x, z) - 0.1, z, yaw: i * 1.9 + 1.1, s, sy: s * 1.1, hsl: [0.22, 0.42, 0.66] as [number, number, number] };
    }));

    const geo = m.geometry(), mat = new MeshStandardMaterial({ vertexColors: true, roughness: 0.8 });
    const mesh = new Mesh(geo, mat), sheet = signs.build();
    mesh.castShadow = mesh.receiveShadow = true;
    const root = new Group();
    root.name = 'tile +2_-1';
    root.add(tower.object, mesh, ...(sheet ? [sheet] : []), ...(tree ? [tree.object] : []));
    // the lamp by the door
    addLamps(LAMPS, [{ x: TOWER.x + 8.2 * Math.cos(-0.37), y: base + 2.6, z: TOWER.z + 8.2 * Math.sin(-0.37), r: 8, k: 0.6 }]);
    const col = solid.trimesh();
    ctx.onUnmounted(() => { removeLamps(LAMPS); tower.dispose(); tree?.dispose(); signs.dispose(); geo.dispose(); mat.dispose(); });
    return () => (
        <group>
            <primitive object={root} />
            <Collider shape="trimesh" args={[col.vertices, col.indices]} />
        </group>
    );
});

// The moose park's sign by the path and the few things in its glade (park.ts): a rack of leafy twigs and two logs to sit
// by. The moose are the moose layer's own (Moose.tsx). Made near the player only.
import { component } from 'sigx';
import { useRapier } from '@sigx/three-rapier';
import { Color, Group, Mesh, MeshStandardMaterial } from 'three';
import { MeshBuilder, standingBox } from '@elmhood/town-kit';
import { solidMesh } from '../physics/solidMesh.ts';
import { useTimedFrame } from '../meter/timing.ts';
import { dropCollider } from '../physics/dropCollider.ts';
import { me } from '../state.ts';
import { dropPostSign, postSign } from '../world/postSign.ts';
import { heightAt } from '../world/terrain.ts';
import { PARK, SIGN } from './park.ts';

const NEAR = 250, DROP = 320;
const LOG = new Color('#7a5f43'), END = new Color('#c9ab7e'), WOOD = new Color('#6b4a2f'), LEAF = [new Color('#6fa04a'), new Color('#83b457'), new Color('#5d8c40')];
/** The rack beside the sign, and the logs at the glade's edge towards it: x, z and the way they lie. */
const RACK = { x: SIGN.x + 1.2, z: SIGN.z + 2.6 }, LOGS = [[PARK.x - 13, PARK.z - 3.5, 0.5], [PARK.x - 12.5, PARK.z + 3.5, -0.35]] as const;

function paint(c: CanvasRenderingContext2D) {
    c.fillStyle = '#2f4a2c'; c.fillRect(0, 0, 512, 256);
    c.strokeStyle = '#e9dcc0'; c.lineWidth = 6; c.strokeRect(10, 10, 492, 236);
    c.fillStyle = '#f6efe4'; c.textAlign = 'center';
    c.font = '700 72px Fredoka, Nunito, sans-serif'; c.fillText('Älgparken', 256, 88, 460);
    c.fillStyle = '#f2c14e'; c.font = '700 42px Nunito, sans-serif'; c.fillText('Inget staket', 256, 144, 460);
    c.fillStyle = '#f6efe4'; c.font = '700 34px Nunito, sans-serif'; c.fillText('Stå still och bjud på löv', 256, 208, 460);
}

export const MoosePark = component((ctx) => {
    const root = new Group(), rapier = useRapier();
    root.name = 'moose park';
    const wood = new MeshStandardMaterial({ vertexColors: true, roughness: 0.9 });
    let made: { sign: Group; mesh: Mesh; collider: number } | null = null, lookIn = 0;

    const make = () => {
        const R = rapier.rapier, world = rapier.world, gs = heightAt(SIGN.x, SIGN.z), gr = heightAt(RACK.x, RACK.z), gl = LOGS.map(([x, z]) => heightAt(x, z));
        if (!R || !world || gs == null || gr == null || gl.some((g) => g == null)) return;
        const m = new MeshBuilder();
        for (const u of [-0.55, 0.55]) standingBox(m, RACK.x, RACK.z + u, gr - 0.2, gr + 1.0, 0.05, 0.05, 1, 0, WOOD);
        for (const y of [0.45, 0.95]) standingBox(m, RACK.x, RACK.z, gr + y - 0.03, gr + y + 0.03, 0.03, 0.6, 1, 0, WOOD);
        // twigs leaning in it, steady ones: by their number
        for (let i = 0; i < 11; i++) {
            const z = RACK.z - 0.5 + i * 0.1, x = RACK.x + ((i * 7) % 5) * 0.03 - 0.06, top = gr + 1.15 + ((i * 3) % 4) * 0.07;
            standingBox(m, x, z, gr, top, 0.012, 0.012, 1, 0, WOOD);
            for (let k = 0; k < 4; k++) standingBox(m, x + (k % 2 ? 0.05 : -0.05), z + (k > 1 ? 0.04 : -0.04), top - 0.12 * k - 0.06, top - 0.12 * k + 0.02, 0.05, 0.035, 0.8, 0.6, LEAF[(i + k) % 3]!);
        }
        LOGS.forEach(([x, z, a], i) => {
            const ux = Math.sin(a), uz = Math.cos(a), g = gl[i]!;
            standingBox(m, x, z, g - 0.05, g + 0.38, 1.5, 0.2, ux, uz, LOG);
            for (const s of [-1, 1]) standingBox(m, x + ux * 1.505 * s, z + uz * 1.505 * s, g, g + 0.34, 0.01, 0.16, ux, uz, END);
        });
        const sign = postSign({ w: 1.7, y: 1.55, at: 0.7, top: 2.0 }, wood, paint);
        sign.position.set(SIGN.x, gs, SIGN.z);
        sign.rotation.y = -SIGN.yaw;    // its face towards the path (west)
        for (const u of [-0.7, 0.7]) standingBox(m, SIGN.x, SIGN.z + u, gs - 0.2, gs + 2, 0.05, 0.05, 1, 0, WOOD);
        // its back towards the glade: plain boards
        standingBox(m, SIGN.x + 0.03, SIGN.z, gs + 1.12, gs + 1.98, 0.012, 0.85, 1, 0, WOOD);
        const t = m.trimesh(), mesh = new Mesh(m.geometry(), wood);
        mesh.castShadow = mesh.receiveShadow = true;
        root.add(mesh, sign);
        made = { sign, mesh, collider: solidMesh(world, R, t) };
    };
    const drop = () => {
        if (!made) return;
        dropCollider(rapier.world, made.collider);
        made.mesh.geometry.dispose(); made.mesh.removeFromParent();
        dropPostSign(made.sign);
        made = null;
    };
    useTimedFrame('djur', (_, dt) => {
        if ((lookIn -= dt) > 0) return;
        lookIn = 0.5;
        const d = Math.hypot(PARK.x - me.position.x, PARK.z - me.position.z);
        if (made ? d > DROP : d < NEAR) { if (made) drop(); else make(); }
    });
    ctx.onUnmounted(() => { drop(); wood.dispose(); });
    return () => <primitive object={root} />;
});

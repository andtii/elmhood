// Fishing in the world: while the local player fishes (state.ts), a rod in front of them, the line from
// its tip and the float out on the water, bobbing as game.ts says. Nothing is drawn otherwise; one
// small mesh, made once and hidden.
import { component } from 'sigx';
import { Vector3, BufferGeometry, CylinderGeometry, Float32BufferAttribute, Group, Line, LineBasicMaterial, Mesh, MeshStandardMaterial, SphereGeometry } from 'three';
import { useTimedFrame } from '../meter/timing.ts';
import { me } from '../state.ts';
import { FOOT } from '../physics/playerBody.ts';
import { waterAt } from '../world/light/state.ts';
import { floatDip } from './game.ts';
import { at, fiske } from './state.ts';
import { floatAt } from './spots.ts';

/** The rod's length (m) and how steeply it points up. */
const ROD = 2.4, UP = 0.6, SIDE = 1.2;

export const Fiske = component((ctx) => {
    const root = new Group();
    root.visible = false;
    const rodGeo = new CylinderGeometry(0.018, 0.035, ROD, 6).translate(0, ROD / 2, 0);
    const rodMat = new MeshStandardMaterial({ color: '#c8a46a', roughness: 0.6 });
    const rod = new Mesh(rodGeo, rodMat);
    const floatGeo = new SphereGeometry(0.11, 10, 8);
    const floatMat = new MeshStandardMaterial({ color: '#e8382a', roughness: 0.4 });
    const float = new Mesh(floatGeo, floatMat);
    const top = new Mesh(new SphereGeometry(0.08, 8, 6, 0, Math.PI * 2, 0, Math.PI / 2), new MeshStandardMaterial({ color: '#f4f4f0', roughness: 0.4 }));
    top.position.y = 0.02;
    float.add(top);
    const lineGeo = new BufferGeometry();
    lineGeo.setAttribute('position', new Float32BufferAttribute(new Float32Array(6), 3));
    const lineMat = new LineBasicMaterial({ color: '#dfe6ea', transparent: true, opacity: 0.7 });
    const line = new Line(lineGeo, lineMat);
    line.frustumCulled = false;
    root.add(rod, float, line);
    let t = 0;
    const tip = new Vector3();

    useTimedFrame('fiske', (_, dt) => {
        const g = fiske.round, s = at.spot;
        root.visible = !!g && !!s;
        if (!g || !s) return;
        t += dt;
        const p = me.position, yaw = me.yaw, fx = -Math.sin(yaw), fz = -Math.cos(yaw);
        // the hand: a little to the right and in front, at the waist
        const hx = p.x + fx * 0.35 - fz * 0.25, hz = p.z + fz * 0.35 + fx * 0.25, hy = p.y - FOOT + 1.0;
        rod.position.set(hx, hy, hz);
        rod.rotation.set(-(Math.PI / 2 - UP) * (g.phase === 'caught' ? 0.55 : 1), yaw, 0, 'YXZ');
        rod.updateMatrixWorld();
        rod.localToWorld(tip.set(0, ROD, 0));
        // (a little to the rod's side, so the float isn't hidden behind oneself)
        const [cx, cz] = floatAt(s.x, s.z, s.yaw), ox = cx - fz * SIDE, oz = cz + fx * SIDE, level = waterAt(ox, oz) ?? p.y - FOOT - 0.6;
        float.position.set(ox, level + 0.03 - floatDip(g, t), oz);
        const a = lineGeo.getAttribute('position') as Float32BufferAttribute;
        a.setXYZ(0, tip.x, tip.y, tip.z);
        a.setXYZ(1, ox, float.position.y + 0.11, oz);
        a.needsUpdate = true;
    });
    ctx.onUnmounted(() => { rodGeo.dispose(); rodMat.dispose(); floatGeo.dispose(); floatMat.dispose(); lineGeo.dispose(); lineMat.dispose(); top.geometry.dispose(); (top.material as MeshStandardMaterial).dispose(); });
    return () => <primitive object={root} />;
});

// The dogs' bathing place drawn and solid near the player: the trodden path down, the blue signs that show the way, the bin.
import { component } from 'sigx';
import { useRapier } from '@sigx/three-rapier';
import { Color, Group, Mesh, MeshStandardMaterial } from 'three';
import { LocalFrame, MeshBuilder, frameBox } from '@elmhood/town-kit';
import { useTimedFrame } from '../meter/timing.ts';
import { dropCollider } from '../physics/dropCollider.ts';
import { solidMesh } from '../physics/solidMesh.ts';
import { me } from '../state.ts';
import { arrowSign, pointing } from '../world/arrowSign.ts';
import { gravelPath } from '../world/ground/laidPath.ts';
import { standOn } from '../world/ground/standOn.ts';
import { genTileAt } from '../world/terrain.ts';
import { DOG_BATH } from './dogBath.ts';

const NEAR = 220, DROP = 300;
const TRODDEN = new Color('#7d6d57'), GREEN = new Color('#2f5d3a'), DARK = new Color('#25282a'), WHITE = new Color('#e8e8e2'), STEEL = new Color('#a9aeb1');

/** Blue, pointed, black beside its point; a white dog that swims over two waves. */
function paint(d: CanvasRenderingContext2D) {
    d.fillStyle = '#17191b'; d.fillRect(0, 0, 512, 256);
    d.fillStyle = '#2478e0'; d.beginPath(); d.moveTo(0, 0); d.lineTo(360, 0); d.lineTo(500, 128); d.lineTo(360, 256); d.lineTo(0, 256); d.fill();
    d.fillStyle = d.strokeStyle = '#ffffff'; d.lineCap = d.lineJoin = 'round';
    d.beginPath(); d.moveTo(98, 150); d.quadraticCurveTo(96, 100, 128, 96); d.lineTo(205, 92); d.lineTo(222, 40); d.lineTo(240, 58); d.lineTo(262, 56); d.lineTo(292, 74); d.lineTo(286, 90); d.lineTo(256, 94); d.lineTo(248, 150); d.fill();
    d.lineWidth = 15; d.beginPath(); d.moveTo(108, 106); d.quadraticCurveTo(82, 86, 88, 56); d.stroke();
    d.lineWidth = 17;
    for (const y of [172, 214]) { d.beginPath(); d.moveTo(52, y); for (let i = 0; i < 4; i++) d.quadraticCurveTo(84 + i * 66, y + (i % 2 ? -26 : 26), 118 + i * 66, y); d.stroke(); }
}

export const DogBath = component((ctx) => {
    const root = new Group(), rapier = useRapier(), stuff = new MeshStandardMaterial({ vertexColors: true, roughness: 0.8 });
    root.name = 'dog-bath';
    let made = false, collider = 0, lookIn = 0;
    const [mx, mz] = DOG_BATH.path[0]!;
    const drop = () => {
        if (!made) return;
        made = false; dropCollider(rapier.world, collider);
        root.traverse((o) => { const m = o as Mesh; if (!m.isMesh) return; m.geometry.dispose(); const mat = m.material as MeshStandardMaterial; if (mat !== stuff) { mat.map?.dispose(); mat.dispose(); } });
        root.clear();
    };
    const make = () => {
        const R = rapier.rapier, world = rapier.world, tile = genTileAt(mx, mz), b = DOG_BATH.bin, foot = standOn(...b.at), signs = DOG_BATH.signs.map((s) => standOn(...s.at));
        if (!R || !world || !tile?.terrain[0] || !foot?.sure || signs.some((s) => !s)) return;
        const m = new MeshBuilder(), solid = new MeshBuilder(), way = new MeshBuilder(), f = new LocalFrame(b.at[0], b.at[1], -b.yaw, foot.y);
        gravelPath(tile, way, DOG_BATH.path, 1.3, TRODDEN);
        // the bin on its post, a box of bags over it
        frameBox(m, f, -0.03, 0.03, -0.03, 0.03, -0.4, 1.5, STEEL);
        frameBox(m, f, -0.19, 0.19, 0.03, 0.31, 0.35, 0.9, GREEN); frameBox(m, f, -0.21, 0.21, 0.02, 0.33, 0.9, 0.94, DARK);
        frameBox(m, f, -0.12, 0.12, 0.03, 0.13, 1.12, 1.42, DARK); frameBox(m, f, -0.09, 0.09, 0.13, 0.135, 1.24, 1.38, WHITE);
        frameBox(solid, f, -0.2, 0.2, -0.04, 0.32, 0, 1.45, STEEL);
        const lie = new Mesh(way.geometry(), stuff), bin = new Mesh(m.geometry(), stuff);
        lie.receiveShadow = bin.castShadow = bin.receiveShadow = true;
        root.add(lie, bin);
        DOG_BATH.signs.forEach((s, i) => {
            const y = signs[i]!.y, sign = arrowSign({ w: 0.8, top: 2.2 }, stuff, paint);
            sign.position.set(s.at[0], y, s.at[1]); sign.rotation.y = pointing(s.at, s.to);
            root.add(sign);
            frameBox(solid, new LocalFrame(s.at[0], s.at[1], 0, y), -0.04, 0.04, -0.04, 0.04, 0, 2.2, STEEL);
        });
        collider = solidMesh(world, R, solid.trimesh());
        made = true;
    };
    useTimedFrame('hundbad', (_, dt) => {
        if ((lookIn -= dt) > 0) return;
        lookIn = 0.5;
        const d = Math.hypot(mx - me.position.x, mz - me.position.z);
        if (made ? d > DROP : d < NEAR) (made ? drop : make)();
    });
    ctx.onUnmounted(() => { drop(); stuff.dispose(); });
    return () => <primitive object={root} />;
});

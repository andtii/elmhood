// A clear entrance at every place a game is played (games/spots.ts): a lit pole with the game's
// sign at the top, turned to whoever looks at it, a glowing ring on the ground where the game
// starts, and the game's icon floating high above, so it is seen over the roofs from far off.
// Nothing collides and nothing is sent: every client draws the same from the same list.
import { component } from 'sigx';
import { useThree } from '@sigx/three';
import {
    CanvasTexture, CylinderGeometry, DoubleSide, Group, Mesh, MeshBasicMaterial, MeshStandardMaterial,
    PlaneGeometry, RingGeometry, SRGBColorSpace, Sprite, SpriteMaterial,
} from 'three';
import { useTimedFrame } from '../meter/timing.ts';
import { heightAt } from '../world/terrain.ts';
import { addLamps, removeLamps } from '../sky/lamps.ts';
import { GAME_SPOTS, type GameSpot } from './spots.ts';

/** The pole stands this far to the side of where the game starts, so it never stands in the way. */
const SIDE = 2.4;
const POLE_H = 4.2, SIGN_W = 2.8, SIGN_H = 1.05;
/** The sign is drawn within this, the floating icon within FAR. */
const NEAR = 220, FAR = 650;

function signTexture(s: GameSpot): CanvasTexture {
    const c = document.createElement('canvas');
    c.width = 512; c.height = 192;
    const g = c.getContext('2d')!;
    g.fillStyle = s.bg;
    g.beginPath(); g.roundRect(4, 4, 504, 184, 36); g.fill();
    g.lineWidth = 8; g.strokeStyle = s.ink; g.stroke();
    g.font = '96px system-ui, "Apple Color Emoji", "Segoe UI Emoji"';
    g.textBaseline = 'middle'; g.textAlign = 'center';
    g.fillText(s.icon, 96, 100);
    g.fillStyle = s.ink;
    let size = 54;
    const name = s.name;
    do { g.font = `600 ${size}px Fredoka, system-ui, sans-serif`; size -= 2; } while (g.measureText(name).width > 330 && size > 24);
    g.textAlign = 'left';
    g.fillText(name, 166, 82);
    g.font = '500 30px Fredoka, system-ui, sans-serif';
    g.globalAlpha = 0.8;
    g.fillText(s.kind === 'arcade' ? 'Spelhall · gå in' : s.kind === 'elljus' ? 'Skidor när det är snö, annars löpning' : 'Spela här!', 168, 140);
    const t = new CanvasTexture(c);
    t.colorSpace = SRGBColorSpace;
    t.anisotropy = 4;
    return t;
}

function iconTexture(s: GameSpot): CanvasTexture {
    const c = document.createElement('canvas');
    c.width = c.height = 128;
    const g = c.getContext('2d')!;
    g.fillStyle = s.bg;
    g.beginPath(); g.arc(64, 64, 60, 0, Math.PI * 2); g.fill();
    g.lineWidth = 7; g.strokeStyle = s.ink; g.stroke();
    g.font = '72px system-ui, "Apple Color Emoji", "Segoe UI Emoji"';
    g.textBaseline = 'middle'; g.textAlign = 'center';
    g.fillText(s.icon, 64, 70);
    const t = new CanvasTexture(c);
    t.colorSpace = SRGBColorSpace;
    return t;
}

type Built = { spot: GameSpot; root: Group; sign: Mesh; beacon: Sprite; ring: Mesh; placed: boolean; px: number; pz: number };

export const Entrances = component((ctx) => {
    const three = useThree();
    const poleGeo = new CylinderGeometry(0.07, 0.09, POLE_H, 8);
    poleGeo.translate(0, POLE_H / 2, 0);
    const poleMat = new MeshStandardMaterial({ color: '#3a3f47', roughness: 0.6, metalness: 0.4 });
    const signGeo = new PlaneGeometry(SIGN_W, SIGN_H);
    const ringGeo = new RingGeometry(1.15, 1.45, 40);
    ringGeo.rotateX(-Math.PI / 2);
    const disposables: { dispose(): void }[] = [poleGeo, poleMat, signGeo, ringGeo];

    const built: Built[] = GAME_SPOTS.map((spot) => {
        const root = new Group();
        root.name = `entré ${spot.id}`;
        root.visible = false;
        const signTex = signTexture(spot), iconTex = iconTexture(spot);
        const signMat = new MeshBasicMaterial({ map: signTex, side: DoubleSide, toneMapped: false });
        const ringMat = new MeshBasicMaterial({ color: spot.ink, transparent: true, opacity: 0.55, depthWrite: false, toneMapped: false });
        const iconMat = new SpriteMaterial({ map: iconTex, toneMapped: false, depthTest: false, transparent: true });
        disposables.push(signTex, iconTex, signMat, ringMat, iconMat);
        // the pole to the right of the spot as one faces the game (forward is (−sin yaw, −cos yaw))
        const rx = Math.cos(spot.yaw), rz = -Math.sin(spot.yaw);
        const px = spot.x + rx * SIDE, pz = spot.z + rz * SIDE;
        const pole = new Mesh(poleGeo, poleMat);
        pole.position.set(px - spot.x, 0, pz - spot.z);
        const sign = new Mesh(signGeo, signMat);
        sign.position.set(px - spot.x, POLE_H + SIGN_H / 2 - 0.1, pz - spot.z);
        const ring = new Mesh(ringGeo, ringMat);
        ring.position.y = 0.06;
        ring.renderOrder = 1;
        const beacon = new Sprite(iconMat);
        beacon.position.set(0, 9, 0);
        beacon.scale.set(2.6, 2.6, 1);
        beacon.renderOrder = 10;
        root.add(pole, sign, ring, beacon);
        root.position.set(spot.x, 0, spot.z);
        return { spot, root, sign, beacon, ring, placed: false, px, pz };
    });

    const group = new Group();
    group.name = 'spelentréer';
    for (const b of built) group.add(b.root);

    let lampsAt = 0, t = 0;
    useTimedFrame('spelentréer', (_, dt) => {
        t += dt;
        const cam = three.camera;
        if (!cam) return;
        const cx = cam.position.x, cz = cam.position.z;
        let fresh = false;
        for (const b of built) {
            if (!b.placed) {
                const y = heightAt(b.spot.x, b.spot.z);
                if (y == null) continue;
                const yp = heightAt(b.px, b.pz) ?? y;
                b.root.position.y = y;
                b.root.children[0].position.y = yp - y;            // the pole on its own ground
                b.sign.position.y = yp - y + POLE_H + SIGN_H / 2 - 0.1;
                b.placed = true;
                fresh = true;
            }
            const d = Math.hypot(b.spot.x - cx, b.spot.z - cz);
            b.root.visible = d < FAR;
            if (!b.root.visible) continue;
            const near = d < NEAR;
            b.sign.visible = b.ring.visible = b.root.children[0].visible = near;
            if (near) {
                // the sign turns about its pole to face the camera
                b.sign.rotation.y = Math.atan2(cx - b.px, cz - b.pz);
                (b.ring.material as MeshBasicMaterial).opacity = 0.4 + 0.2 * Math.sin(t * 2.4 + b.spot.x);
            }
            // the icon bobs a little, stays readable from far (grows with distance) and fades close by
            const s = Math.min(9, 2.4 + d * 0.012);
            b.beacon.scale.set(s, s, 1);
            b.beacon.position.y = 8 + s * 0.5 + Math.sin(t * 1.3 + b.spot.z) * 0.25;
            (b.beacon.material as SpriteMaterial).opacity = Math.min(1, Math.max(0, (d - 6) / 14));
        }
        if (fresh || (lampsAt === 0 && built.some((b) => b.placed))) {
            lampsAt = 1;
            addLamps('spelentréer', built.filter((b) => b.placed).map((b) => ({ x: b.px, y: b.root.position.y + POLE_H + 0.6, z: b.pz, r: 9, k: 0.7 })));
        }
    });

    ctx.onUnmounted(() => { removeLamps('spelentréer'); for (const d of disposables) d.dispose(); });
    return () => <primitive object={group} />;
});

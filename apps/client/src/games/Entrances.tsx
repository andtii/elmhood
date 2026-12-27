// A clear entrance at every place a game is played (games/spots.ts): a lit pole with the game's
// sign at the top (signFace.ts), turned to whoever looks at it, the floating mark where the game
// starts (world/placeMark.ts), and the game's icon floating high above, so it is seen over the roofs from far off.
// Nothing collides and nothing is sent: every client draws the same from the same list. A place's
// pictures are made only when the camera first comes within FAR of it, and let go well beyond; the
// icons are hidden by houses, and not shown indoors, during a game or in photo mode.
import { component } from 'sigx';
import { useThree } from '@sigx/three';
import {
    type CanvasTexture, CylinderGeometry, Group, Mesh, MeshBasicMaterial, MeshStandardMaterial, SphereGeometry, Sprite, SpriteMaterial,
} from 'three';
import { canvasPicture } from '@elmhood/town-kit';
import { joined } from '../world/painted.ts';
import { placeMark, tickMarks } from '../world/placeMark.ts';
import { PLATE, paintBadge, plateGeometry, signPicture } from './signFace.ts';
import { useTimedFrame } from '../meter/timing.ts';
import { heightAt } from '../world/terrain.ts';
import { standOn } from '../world/ground/standOn.ts';
import { addLamps, removeLamps } from '../sky/lamps.ts';
import { GAME_SPOTS, entranceAt, type GameSpot } from './spots.ts';
import { hallUi } from '../hall/notes.ts';
import { busy } from './state.ts';
import { view } from '../hud/view.ts';
import { sledding } from '../sledding/state.ts';
import { gym } from '../gym/state.ts';

/** The pole stands this far to the side of where the game starts, so it never stands in the way. */
const SIDE = 2.4;
const POLE_H = 4.1;
/** What the second line says when the place has none of its own. */
const noteOf = (s: GameSpot) => s.note ?? (s.kind === 'arcade' ? 'Spelhall · gå in' : s.kind === 'elljus' ? 'Skidor november–mars' : 'Spela här!');
/** The sign and the mark are drawn within this, the floating icon within FAR. */
const NEAR = 220, FAR = 650;
/** A place's pictures are let go this far off (m): a little beyond FAR, so they aren't made again at once. */
const LET_GO = 800;

function iconTexture(s: GameSpot): CanvasTexture {
    return canvasPicture(128, 128, (g) => paintBadge(g, s.icon, 64, 64, 124, s.ink, s.bg, 0.24), 1, 'seen')!;
}

type Built = { spot: GameSpot; at: { x: number; z: number; yaw: number }; root: Group; sign: Mesh; beacon: Sprite; ring: Mesh | null; /** it stands on the street as drawn, not only on the terrain under it */ sure: boolean; placed: boolean; px: number; pz: number;
    /** its pictures and their materials, made within FAR, let go beyond LET_GO */
    made: { signTex: CanvasTexture; iconTex: CanvasTexture; signMat: MeshBasicMaterial; iconMat: SpriteMaterial } | null };

export const Entrances = component((ctx) => {
    const three = useThree();
    // the pole, its foot well down in a slope, and the collar the plate stands in
    const poleGeo = joined([new CylinderGeometry(0.06, 0.08, POLE_H + 0.6, 10).translate(0, POLE_H / 2 - 0.3, 0), new CylinderGeometry(0.12, 0.09, 0.16, 10).translate(0, POLE_H - 0.06, 0), new SphereGeometry(0.15, 10, 5, 0, Math.PI * 2, 0, Math.PI / 2)]);
    const poleMat = new MeshStandardMaterial({ color: '#3a3f47', roughness: 0.6, metalness: 0.4 });
    const signGeo = plateGeometry();
    const disposables: { dispose(): void }[] = [poleGeo, poleMat, signGeo];

    const built: Built[] = GAME_SPOTS.map((spot) => {
        const root = new Group();
        root.name = `entré ${spot.id}`;
        root.visible = false;
        // a pub's on the street before its door (spots.ts), never at a table inside
        const at = entranceAt(spot);
        // the pole to the right of the spot (or the left, where that is clearer) as one faces the game (forward is (−sin yaw, −cos yaw))
        const rx = Math.cos(at.yaw), rz = -Math.sin(at.yaw);
        const side = spot.left ? -SIDE : SIDE, px = at.x + rx * side, pz = at.z + rz * side;
        const pole = new Mesh(poleGeo, poleMat);
        pole.position.set(px - at.x, 0, pz - at.z);
        const sign = new Mesh(signGeo);
        sign.position.set(px - at.x, 0, pz - at.z);
        const beacon = new Sprite();
        beacon.position.set(0, 9, 0);
        beacon.scale.set(2.6, 2.6, 1);
        beacon.renderOrder = 10;
        root.add(pole, sign, beacon);
        root.position.set(at.x, 0, at.z);
        return { spot, at, root, sign, beacon, ring: null, sure: false, placed: false, px, pz, made: null };
    });
    /** Its pictures, the first time it is near. */
    function make(b: Built) {
        const signTex = signPicture(b.spot, noteOf(b.spot))!, iconTex = iconTexture(b.spot);
        const signMat = new MeshBasicMaterial({ map: signTex, vertexColors: true, toneMapped: false });
        // houses hide it (depth test); it writes no depth, so it never cuts what is drawn after it
        const iconMat = new SpriteMaterial({ map: iconTex, toneMapped: false, depthWrite: false, transparent: true });
        b.sign.material = signMat; b.beacon.material = iconMat;
        b.made = { signTex, iconTex, signMat, iconMat };
    }
    /** The ring and the pole, on what is drawn there: the paving over the terrain, once the tile's ground is solid (standOn.ts). */
    function stand(b: Built) {
        const on = (x: number, z: number) => standOn(x, z), foot = on(b.at.x, b.at.z);
        if (!foot || (b.ring && !foot.sure)) return;
        b.sure = foot.sure;
        const y = b.root.position.y, pole = (on(b.px, b.pz)?.y ?? y) - y;
        b.root.children[0]!.position.y = pole;
        b.sign.position.y = pole + POLE_H + PLATE.h / 2;
        dropRing(b);
        b.root.add(b.ring = placeMark(b.spot.ink, (dx, dz) => (on(b.at.x + dx, b.at.z + dz)?.y ?? y) - y));
    }
    function dropRing(b: Built) { b.ring?.geometry.dispose(); b.ring?.removeFromParent(); b.ring = null; }
    function letGo(b: Built) {
        dropRing(b); b.sure = false;
        if (!b.made) return;
        for (const d of Object.values(b.made)) d.dispose();
        b.made = null;
        b.root.visible = false;
    }

    const group = new Group();
    group.name = 'spelentréer';
    for (const b of built) group.add(b.root);

    let lampsAt = 0, t = 0, again = 0;
    useTimedFrame('spelentréer', (_, dt) => {
        t += dt;
        tickMarks(t);
        const cam = three.camera;
        if (!cam) return;
        const cx = cam.position.x, cz = cam.position.z;
        // none indoors (in a hall, in Lokstallarna), during a game, or in photo mode
        group.visible = !hallUi.hall && !busy() && !gym.on && !view.photo;
        const look = (again -= dt) < 0;
        if (look) again = 0.5;
        let fresh = false;
        for (const b of built) {
            if (!b.placed) {
                const y = heightAt(b.at.x, b.at.z);
                if (y == null) continue;
                const yp = heightAt(b.px, b.pz) ?? y;
                b.root.position.y = y;
                b.root.children[0].position.y = yp - y;            // the pole on its own ground
                b.sign.position.y = yp - y + POLE_H + PLATE.h / 2;
                b.placed = true;
                fresh = true;
            }
            const d = Math.hypot(b.at.x - cx, b.at.z - cz);
            if (d > LET_GO) { letGo(b); continue; }
            // a place of one season only (Paradisbacken's pulkor in the snow, its lift without)
            const season = !b.spot.season || (b.spot.season === 'snow') === sledding.snow;
            b.root.visible = d < FAR && group.visible && season;
            if (!b.root.visible) continue;
            if (!b.made) make(b);
            const near = d < NEAR;
            if (near && !b.sure && (!b.ring || look)) stand(b);
            if (b.ring) b.ring.visible = near;
            b.sign.visible = b.root.children[0].visible = near;
            if (near) {
                // the sign turns about its pole to face the camera
                b.sign.rotation.y = Math.atan2(cx - b.px, cz - b.pz);
                // and sways a little
                b.sign.rotation.z = 0.022 * Math.sin(t * 1.1 + b.spot.x);
            }
            // the icon bobs a little, stays readable from far (grows with distance) and fades close by
            const s = Math.min(9, 2.4 + d * 0.012);
            b.beacon.scale.set(s, s, 1);
            b.beacon.position.y = 8 + s * 0.5 + Math.sin(t * 1.3 + b.spot.z) * 0.25;
            b.made!.iconMat.opacity = Math.min(1, Math.max(0, (d - 6) / 14));
        }
        if (fresh || (lampsAt === 0 && built.some((b) => b.placed))) {
            lampsAt = 1;
            addLamps('spelentréer', built.filter((b) => b.placed).map((b) => ({ x: b.px, y: b.root.position.y + POLE_H + 0.6, z: b.pz, r: 9, k: 0.7 })));
        }
    });

    ctx.onUnmounted(() => { removeLamps('spelentréer'); for (const b of built) letGo(b); for (const d of disposables) d.dispose(); });
    return () => <primitive object={group} />;
});

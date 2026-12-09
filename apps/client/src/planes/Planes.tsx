// Real aircraft over Älmhult in the sky (data from our game server, see sky.ts), with contrails
// high up and a faint rumble while one is overhead (sound.ts).
//
// Planes are kilometres away and the camera sees 1200 m, so a plane further than NEAR is drawn
// on a sphere NEAR metres around the camera, in its true direction, scaled down by the same
// ratio, and then made larger (never smaller than MIN_SIZE): not true to life, but fun to spot.
// They are drawn after the sky, so they fly below the clouds.
// The ground's curve takes far, low planes below the horizon.
import { component } from 'sigx';
import { useFrame, useThree } from '@sigx/three';
import { DoubleSide, DynamicDrawUsage, Group, InstancedMesh, Matrix4, MeshBasicMaterial, MeshStandardMaterial, Quaternion, Vector3, Euler } from 'three';
import { me } from '../state.ts';
import { planeSky, serverNow, watchPlanes } from './sky.ts';
import { curveDrop, hasContrail, lengthOf, loudness, placeAt, type Place } from './geo.ts';
import { planeGeometry, trailFade, trailGeometry } from './model.ts';
import { closeRumble, setRumble } from './sound.ts';

const MAX = 96;
const NEAR = 1000;               // metres: real place inside this, projected onto it beyond
const TRAIL = 8;                 // contrail length, in plane lengths (it fades out along it)
const MIN_SIZE = 50;             // metres at NEAR: about 3°, bigger than life so planes are fun to spot

export const Planes = component((ctx) => {
    const three = useThree();
    const geo = planeGeometry(), trailGeo = trailGeometry(TRAIL), fade = trailFade();
    const mat = new MeshStandardMaterial({ vertexColors: true, roughness: 0.5, metalness: 0.1, fog: false });
    const trailMat = new MeshBasicMaterial({ color: '#ffffff', alphaMap: fade, transparent: true, opacity: 0.8, depthWrite: false, side: DoubleSide, fog: false });
    const planes = new InstancedMesh(geo, mat, MAX), trails = new InstancedMesh(trailGeo, trailMat, MAX);
    for (const im of [planes, trails]) { im.instanceMatrix.setUsage(DynamicDrawUsage); im.frustumCulled = false; im.count = 0; }
    planes.name = 'planes';
    // drawn after the sky, so they fly below the clouds (the sky dome writes no depth)
    planes.renderOrder = 10; trails.renderOrder = 11;
    const root = new Group();
    root.add(planes, trails);

    const stopWatch = watchPlanes();
    // dev builds: for checks from the console (count, matrices)
    if (import.meta.env.DEV) (window as unknown as { __planes: unknown }).__planes = { planes, trails, three };
    const place: Place = { x: 0, y: 0, z: 0, yaw: 0 };
    const v = new Vector3(), pos = new Vector3(), scl = new Vector3(), q = new Quaternion(), e = new Euler(), mtx = new Matrix4();
    let soundIn = 0;

    useFrame((_, dt) => {
        const cam = three.camera;
        if (!cam) return;
        const t = serverNow();
        let n = 0, nt = 0, loud = 0;
        for (const p of planeSky.planes) {
            if (n >= MAX) break;
            placeAt(p, t, place);
            const dx = place.x - cam.position.x, dz = place.z - cam.position.z, ground = Math.hypot(dx, dz);
            const y = place.y - curveDrop(ground);
            v.set(dx, y - cam.position.y, dz);
            const d = v.length();
            if (y < cam.position.y && ground > 20000) continue;      // below the horizon
            const L = lengthOf(p);
            let s = L;
            if (d > NEAR) {
                const k = Math.min(8, 1.5 + (d - NEAR) / 1500);
                s = Math.max(MIN_SIZE * Math.min(1, L / 30), (L * NEAR / d) * k);
                pos.copy(cam.position).addScaledVector(v, NEAR / d);
            } else pos.set(place.x, y, place.z);
            e.set(0, place.yaw, 0);
            q.setFromEuler(e);
            scl.set(s, s, s);
            mtx.compose(pos, q, scl);
            planes.setMatrixAt(n++, mtx);
            if (hasContrail(p)) trails.setMatrixAt(nt++, mtx);
            // the rumble: from the real distance to the player, not the camera
            const sd = Math.hypot(place.x - me.position.x, place.y - me.position.y, place.z - me.position.z);
            loud = Math.max(loud, loudness(sd, p.cat));
        }
        planes.count = n; trails.count = nt;
        planes.instanceMatrix.needsUpdate = true; trails.instanceMatrix.needsUpdate = true;
        soundIn += dt;
        if (soundIn > 0.25) { soundIn = 0; setRumble(loud); }
    });

    ctx.onUnmounted(() => {
        stopWatch();
        closeRumble();
        geo.dispose(); trailGeo.dispose(); fade.dispose(); mat.dispose(); trailMat.dispose();
        planes.dispose(); trails.dispose();
    });
    return () => <primitive object={root} />;
});

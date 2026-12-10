// The event billboard on Stortorget (place.ts, model.ts): the trailer, its LED screen cycling the
// town's upcoming events (screen.ts, one canvas texture redrawn every SLIDE_S seconds while the
// player is within DRAW_M, never per frame), a soft glow round the screen, and one static
// collider for the whole rig. It also says when the player stands in front of it (the button in
// EventsView.tsx) and where the screen is on the page (for the view's zoom out of the screen).
// Mounted inside <Physics> (it adds a collider).
import { component } from 'sigx';
import { useThree } from '@sigx/three';
import { useTimedFrame } from '../meter/timing.ts';
import { useRapier } from '@sigx/three-rapier';
import {
    AdditiveBlending, CanvasTexture, Group, Mesh, MeshBasicMaterial, MeshStandardMaterial, PlaneGeometry, SRGBColorSpace, Vector3,
    type PerspectiveCamera,
} from 'three';
import { me } from '../state.ts';
import { heightAt } from '../world/terrain.ts';
import { serverNow } from '../trains/timetable.ts';
import { mapState } from '../map/store.ts';
import { SCREEN, SCREEN_PX, SPOT, canOpen } from './place.ts';
import { FACE, buildTrailer, trailerCollider } from './model.ts';
import { drawSlide } from './screen.ts';
import { slides, statusOf } from './format.ts';
import { currentEvents, eventsData, eventsUi, pictureOf, screenOnPage, watchEvents } from './store.ts';

const SLIDE_S = 7;
/** The screen is redrawn only while the player is this near (m). */
const DRAW_M = 260;

/** A soft halo round the screen: transparent where the screen is, fading out beyond it. */
function glowTexture(): CanvasTexture {
    const c = document.createElement('canvas');
    c.width = 256; c.height = 160;
    const g = c.getContext('2d')!;
    const gw = SCREEN.w + 1.4, gh = SCREEN.h + 1.4;          // the halo plane, m
    const ix = (0.7 / gw) * c.width, iy = (0.7 / gh) * c.height;
    for (let i = 0; i < 24; i++) {
        const t = i / 24;
        g.strokeStyle = `rgba(150,185,255,${(0.5 * (1 - t) ** 2).toFixed(3)})`;
        g.lineWidth = 2;
        g.strokeRect(ix - t * ix, iy - t * iy, c.width - 2 * (ix - t * ix), c.height - 2 * (iy - t * iy));
    }
    const tex = new CanvasTexture(c);
    tex.colorSpace = SRGBColorSpace;
    return tex;
}

export const Billboard = component((ctx) => {
    const three = useThree();
    const rapier = useRapier();
    const root = new Group();
    root.name = 'event-billboard';
    root.rotation.y = SPOT.yaw;
    root.visible = false;

    const geo = buildTrailer().geometry();
    const mat = new MeshStandardMaterial({ vertexColors: true, roughness: 0.55, metalness: 0.05 });
    const body = new Mesh(geo, mat);
    body.castShadow = true; body.receiveShadow = true;
    root.add(body);

    const canvas = document.createElement('canvas');
    canvas.width = SCREEN_PX.w; canvas.height = SCREEN_PX.h;
    const g2 = canvas.getContext('2d')!;
    const tex = new CanvasTexture(canvas);
    tex.colorSpace = SRGBColorSpace; tex.anisotropy = 8;
    const faceGeo = new PlaneGeometry(SCREEN.w, SCREEN.h);
    const faceMat = new MeshBasicMaterial({ map: tex, toneMapped: false });
    const face = new Mesh(faceGeo, faceMat);
    face.position.set(0, FACE.y, FACE.z - 0.004);
    face.rotation.y = Math.PI;                                   // a plane faces +z; the screen faces -z
    root.add(face);

    const glowTex = glowTexture();
    const glowGeo = new PlaneGeometry(SCREEN.w + 1.4, SCREEN.h + 1.4);
    const glowMat = new MeshBasicMaterial({ map: glowTex, transparent: true, blending: AdditiveBlending, depthWrite: false, toneMapped: false, opacity: 0.55 });
    const glow = new Mesh(glowGeo, glowMat);
    glow.position.set(0, FACE.y, FACE.z - 0.001);              // between the bezel and the picture
    glow.rotation.y = Math.PI;
    glow.renderOrder = 2;
    root.add(glow);

    // ---- the screen: the next slide every SLIDE_S seconds, or at once when the list changes
    let index = -1, every = 0, seen = -1;
    const redraw = (advance: boolean) => {
        const now = serverNow();
        const list = slides(currentEvents(now));
        index = advance ? (index + 1) % list.length : Math.min(Math.max(index, 0), list.length - 1);
        drawSlide(g2, list[index], now, statusOf(eventsData.source, eventsData.from), index, list.length, pictureOf);
        tex.needsUpdate = true;
        eventsUi.drawn++;
    };
    void document.fonts?.load(`600 40px Fredoka`).then(() => { if (index >= 0) redraw(false); }, () => {});

    // ---- one static collider for the whole rig, once the ground is there
    let collider = -1, placed = false;
    const place = () => {
        const y = heightAt(SPOT.x, SPOT.z);
        if (y == null) return;
        root.position.set(SPOT.x, y, SPOT.z);
        root.visible = true;
        placed = true;
        const R = rapier.rapier, world = rapier.world;
        if (R && world) {
            const c = trailerCollider();
            const q = { x: 0, y: Math.sin(SPOT.yaw / 2), z: 0, w: Math.cos(SPOT.yaw / 2) };
            collider = world.createCollider(R.ColliderDesc.trimesh(c.vertices, c.indices).setTranslation(SPOT.x, y, SPOT.z).setRotation(q)).handle;
        }
    };

    const stop = watchEvents();
    let look = 0;
    useTimedFrame('skylten', (_, dt) => {
        if (!placed) { place(); if (!placed) return; }
        look -= dt;
        if (look > 0) return;
        look = 0.25;
        const far = Math.hypot(me.position.x - SPOT.x, me.position.z - SPOT.z) > DRAW_M;
        const near = !far && !mapState.open && canOpen(me.position.x, me.position.z, me.yaw);
        if (eventsUi.near !== near) eventsUi.near = near;
        if (far) return;
        every -= 0.25;
        if (seen !== eventsData.version) { seen = eventsData.version; every = SLIDE_S; redraw(index < 0); }
        else if (every <= 0) { every = SLIDE_S; redraw(true); }
    });

    // where the screen is on the page, for the view's zoom
    const corner = new Vector3();
    screenOnPage.rect = () => {
        if (!placed) return null;
        const cam = three.camera as PerspectiveCamera | undefined, el = (three.gl as unknown as { domElement?: HTMLCanvasElement } | undefined)?.domElement;
        if (!cam || !el) return null;
        root.updateMatrixWorld();
        const r = el.getBoundingClientRect();
        let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
        for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
            corner.set((sx * SCREEN.w) / 2, FACE.y + (sy * SCREEN.h) / 2, FACE.z).applyMatrix4(root.matrixWorld).project(cam);
            if (corner.z > 1) return null;                           // behind the camera
            const px = r.left + ((corner.x + 1) / 2) * r.width, py = r.top + ((1 - corner.y) / 2) * r.height;
            x0 = Math.min(x0, px); x1 = Math.max(x1, px); y0 = Math.min(y0, py); y1 = Math.max(y1, py);
        }
        return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
    };

    ctx.onUnmounted(() => {
        stop();
        screenOnPage.rect = null;
        eventsUi.near = false;
        const world = rapier.world;
        if (collider >= 0 && world) { const c = world.getCollider(collider); if (c) world.removeCollider(c, false); }
        geo.dispose(); mat.dispose(); tex.dispose(); faceGeo.dispose(); faceMat.dispose(); glowTex.dispose(); glowGeo.dispose(); glowMat.dispose();
    });
    return () => <primitive object={root} />;
});

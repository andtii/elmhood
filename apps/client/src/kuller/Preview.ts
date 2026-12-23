// A small live 3D preview of a figure for the figure creator: its own renderer and scene, lit
// like the town (same sun colour and strength), drag to spin it round.
import '../sky/worldShading.ts';   // first, before any material is compiled: the title screen loads this before the game
import {
    Color, DirectionalLight, Group, HemisphereLight, CircleGeometry, Mesh, MeshBasicMaterial, PCFShadowMap,
    PerspectiveCamera, Scene, SphereGeometry, SRGBColorSpace, WebGLRenderer,
} from 'three';
import { buildFigure } from './figure.ts';
import { makeFigureAnimator, type Expression, type FigureAnim } from './animate.ts';
import type { CharacterLook } from './look.ts';
import type { Costume } from './costume.ts';
import { KULLER } from './look.ts';
import { mouths } from '../voice/mouths.ts';
import type { petFigure } from '../pets/models.ts';

/** `stage: false`: no backdrop and no snowy mound, only the figure and its shadow on a transparent
 *  canvas (the title screen stands it in its own street). */
export function makePreview(host: HTMLElement, { stage = true }: { stage?: boolean } = {}) {
    const renderer = new WebGLRenderer({ antialias: true, alpha: !stage, premultipliedAlpha: true });
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    renderer.outputColorSpace = SRGBColorSpace;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = PCFShadowMap;
    host.appendChild(renderer.domElement);

    const scene = new Scene();
    if (stage) scene.background = new Color(KULLER.skymning);
    const camera = new PerspectiveCamera(28, 1, 0.1, 50);
    camera.position.set(0, 1.15, 4.6);
    camera.lookAt(0, 0.88, 0);

    scene.add(new HemisphereLight("#dfeaf3", "#5f6b4a", 0.15));
    const sun = new DirectionalLight('#fff1dc', 3.4);
    sun.position.set(-2.2, 3.4, 3.0);
    sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024);
    Object.assign(sun.shadow.camera, { left: -1.5, right: 1.5, top: 2.5, bottom: -1, near: 0.5, far: 12 });
    sun.shadow.normalBias = 0.02;
    scene.add(sun);

    // a soft snowy mound to stand on
    const groundMat = new MeshBasicMaterial({ color: '#EEF0F4' });
    const ground = new Mesh(new SphereGeometry(14, 48, 16, 0, Math.PI * 2, 0, 0.35), groundMat);
    ground.position.y = -14;
    if (stage) scene.add(ground);
    const blobMat = new MeshBasicMaterial({ color: '#2E3A5C', transparent: true, opacity: 0.18, depthWrite: false });
    const blob = new Mesh(new CircleGeometry(0.42, 32), blobMat);
    blob.rotation.x = -Math.PI / 2; blob.scale.y = 0.55; blob.position.y = 0.004;
    scene.add(blob);

    const holder = new Group();
    scene.add(holder);
    let fig: ReturnType<typeof buildFigure> | null = null;
    let anim: ReturnType<typeof makeFigureAnimator> | null = null;
    let current = '', gone = false;
    // the animal along (pets/), beside the figure: its models come only when one is chosen
    let pet: ReturnType<typeof petFigure> | null = null, petKey = '';
    function setPet(look: CharacterLook) {
        const kind = stage && look.pet && look.pet !== 'none' ? look.pet : null, key = kind ? `${kind} ${look.hair}` : '';
        if (key === petKey) return;
        petKey = key;
        const off = () => { if (pet) { holder.remove(pet.group); pet.dispose(); pet = null; } };
        if (!kind) { off(); return; }
        void import('../pets/models.ts').then((m) => {
            if (gone || petKey !== key) return;
            off();
            pet = m.petFigure(kind, look.hair);
            pet.group.position.set(0.66, 0, -0.1);
            pet.group.rotation.y = 0.25;
            holder.add(pet.group);
        }).catch(() => { petKey = ''; });
    }
    let yaw = Math.PI - 0.35, drag = false, lastX = 0, gesture: FigureAnim = 'idle', gestureLeft = 0, exprLeft = 0;

    /** `costume`: a suit worn over the look (hero day's armour), or none. */
    function setLook(look: CharacterLook, costume?: Costume) {
        const key = JSON.stringify([look, costume ?? null]);
        if (key === current) return;
        current = key;
        setPet(look);
        const prev = anim?.expression ?? 'glad';
        if (fig) { holder.remove(fig.mesh); fig.mesh.geometry.dispose(); fig.mesh.skeleton.dispose(); }
        fig = buildFigure(look, false, costume);
        holder.add(fig.mesh);
        anim = makeFigureAnimator(fig.bones, fig.dims, fig.mesh, 0.3);
        anim.setExpression(prev);
    }
    /** Play a gesture for a while ('wave', 'blow'). */
    function play(g: FigureAnim, seconds: number) { gesture = g; gestureLeft = seconds; }
    /** Show an expression for a while, then back to glad. */
    function express(e: Expression, seconds: number) { anim?.setExpression(e); exprLeft = seconds; }

    const el = renderer.domElement;
    el.style.touchAction = 'none';
    const down = (e: PointerEvent) => { drag = true; lastX = e.clientX; el.setPointerCapture(e.pointerId); };
    const move = (e: PointerEvent) => { if (!drag) return; yaw += (e.clientX - lastX) * 0.012; lastX = e.clientX; };
    const up = () => { drag = false; };
    el.addEventListener('pointerdown', down);
    el.addEventListener('pointermove', move);
    el.addEventListener('pointerup', up);
    el.addEventListener('pointercancel', up);

    const resize = () => {
        const w = host.clientWidth, h = host.clientHeight;
        if (!w || !h) return;
        renderer.setSize(w, h, false);
        el.style.width = '100%'; el.style.height = '100%';
        camera.aspect = w / h;
        // keep the whole figure in view on tall and wide boxes
        camera.position.z = 4.6 * Math.max(1, 0.8 / camera.aspect);
        camera.updateProjectionMatrix();
    };
    const ro = new ResizeObserver(resize);
    ro.observe(host);
    resize();

    let talked = false, raf = 0, last = performance.now();
    const frame = (now: number) => {
        raf = requestAnimationFrame(frame);
        const dt = Math.min((now - last) / 1000, 0.1); last = now;
        if (gestureLeft > 0) { gestureLeft -= dt; if (gestureLeft <= 0) gesture = 'idle'; }
        if (exprLeft > 0) { exprLeft -= dt; if (exprLeft <= 0) anim?.setExpression('glad'); }
        holder.rotation.y = yaw;
        // (one's own voice in the mirror)
        if (mouths.mine || talked) { talked = !!mouths.mine; anim?.talk(mouths.mine?.says ?? false, mouths.mine); }
        anim?.update(dt, 0, gesture);
        pet?.update(dt);
        renderer.render(scene, camera);
    };
    raf = requestAnimationFrame(frame);

    return {
        setLook, play, express,
        dispose() {
            cancelAnimationFrame(raf);
            gone = true; pet?.dispose();
            ro.disconnect();
            el.removeEventListener('pointerdown', down);
            el.removeEventListener('pointermove', move);
            el.removeEventListener('pointerup', up);
            el.removeEventListener('pointercancel', up);
            if (fig) { fig.mesh.geometry.dispose(); fig.mesh.skeleton.dispose(); }
            ground.geometry.dispose(); groundMat.dispose(); blob.geometry.dispose(); blobMat.dispose();
            renderer.dispose();
            renderer.forceContextLoss();
            el.remove();
        },
    };
}

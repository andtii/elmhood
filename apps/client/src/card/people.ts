// The people on the card: Kuller figures as in the game, held still in a pose, on a canvas one can
// see through. The camera has no perspective, so a place is given in the card's own pixels.
import { DirectionalLight, Group, HemisphereLight, OrthographicCamera, PCFShadowMap, Scene, SRGBColorSpace, WebGLRenderer } from 'three';
import { makeKullerAvatar } from '../kuller/avatar.ts';
import type { CharacterLook } from '../kuller/look.ts';
import { RiddenBike } from '../bikes/model.ts';

export type Person = {
    look: CharacterLook;
    /** feet, in pixels from the card's top left */
    x: number; y: number;
    /** pixels a metre (a figure is about 1.75 m) */
    size: number;
    /** 0: towards us; positive: turned to our right */
    turn?: number;
    anim?: 'idle' | 'wave' | 'dance' | 'walk' | 'bike';
    /** how long into the pose (s) */
    at?: number;
    child?: boolean;
    /** leaning, in radians */
    lean?: number;
};

export type Light = { sky: string; ground: string; fill: number; sun: string; power: number; from: [number, number, number] };
export const DAY: Light = { sky: '#dfeaf3', ground: '#8a8f6a', fill: 0.55, sun: '#fff1dc', power: 3.1, from: [-2.2, 3.4, 4] };

export function drawPeople(canvas: HTMLCanvasElement, w: number, h: number, people: Person[], light: Light = DAY) {
    const renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true, premultipliedAlpha: true, preserveDrawingBuffer: true });
    renderer.setPixelRatio(devicePixelRatio);
    renderer.setSize(w, h, false);
    renderer.outputColorSpace = SRGBColorSpace;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = PCFShadowMap;
    const scene = new Scene(), camera = new OrthographicCamera(0, w, 0, -h, 1, 4000);
    camera.position.set(0, 0, 2000);
    scene.add(new HemisphereLight(light.sky, light.ground, light.fill));
    const sun = new DirectionalLight(light.sun, light.power);
    sun.position.set(w / 2 + light.from[0] * 300, -h / 2 + light.from[1] * 300, light.from[2] * 300);
    sun.target.position.set(w / 2, -h / 2, 0);
    sun.castShadow = true;
    sun.shadow.mapSize.set(4096, 4096);
    Object.assign(sun.shadow.camera, { left: -w * 0.6, right: w * 0.6, top: w * 0.6, bottom: -w * 0.6, near: 1, far: 4000 });
    sun.shadow.normalBias = 2;
    scene.add(sun, sun.target);
    people.forEach((p, i) => {
        // (a little seen from above, as the painted street is)
        const place = new Group(), a = makeKullerAvatar(p.look, undefined, i * 0.37, p.child);
        place.position.set(p.x, -p.y, 100 + p.y);
        place.rotation.set(0.1, 0, p.lean ?? 0);
        place.scale.setScalar(p.size);
        const turned = new Group();
        turned.rotation.y = Math.PI - (p.turn ?? 0);
        turned.add(a.group);
        place.add(turned);
        scene.add(place);
        const anim = p.anim ?? 'idle', bike = anim === 'bike' ? new RiddenBike(i + 5) : null;
        bike?.seat(a);
        for (let t = 0; t < (p.at ?? 1.2); t += 1 / 30) {
            a.update(1 / 30, anim === 'walk' ? 1.3 : 0, anim === 'bike' ? 'still' : anim === 'walk' ? 'idle' : anim);
            bike?.update(1 / 30, 0, 0, 0, 0, 3);
        }
    });
    renderer.render(scene, camera);
}

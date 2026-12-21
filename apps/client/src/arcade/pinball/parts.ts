import * as T from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { palette, print } from './print.ts';
import { halo, reflections } from '../table/print.ts';
import type { TableDef } from '../games/flipper.ts';

type Parent = T.Object3D;
export function material(color: string, metalness = .1, roughness = .36) {
    return new T.MeshStandardMaterial({ color, metalness, roughness });
}
export function lit(color: string) { return new T.MeshBasicMaterial({ color }); }

// Use playfield (x, y, height) throughout. The camera looks down Three's Y axis towards -Z.
export class Parts {
    scene = new T.Scene();
    fixed = new T.Group();
    chrome = material('#eff7ff', .93, .16);
    brass = material('#ffb961', .69, .23);
    dark = material('#18213b', .62);
    rubber = material('#e3284f');
    ivory = material('#fff4ca');
    white = lit('#fffbea');
    amber = lit('#ffad38');
    ink = material('#080d1a');
    colour;
    neon;
    enamel;
    glow = halo();
    constructor(readonly table: TableDef) {
        this.colour = palette[table.reward];
        this.neon = lit(this.colour.light);
        this.enamel = material(this.colour.ink, .35);
        this.scene.environment = reflections(this.colour.light);
        this.scene.add(this.fixed);
    }
    place<O extends Parent>(parent: Parent, obj: O, x: number, y: number, h: number) {
        obj.position.set(x, h, y);
        parent.add(obj);
        return obj;
    }
    mesh(parent: Parent, geometry: T.BufferGeometry, mat: T.Material, x: number, y: number, h: number) {
        const mesh = this.place(parent, new T.Mesh(geometry, mat), x, y, h);
        mesh.castShadow = mesh.receiveShadow = mat instanceof T.MeshStandardMaterial;
        return mesh;
    }
    box(parent: Parent, mat: T.Material, x: number, y: number, h: number, w: number, d: number, height: number, radius = 0) {
        const geo = radius ? new RoundedBoxGeometry(w, height, d, 2, radius) : new T.BoxGeometry(w, height, d);
        return this.mesh(parent, geo, mat, x, y, h);
    }
    drum(parent: Parent, mat: T.Material, x: number, y: number, h: number, r: number, height: number, top = r, n = 32) {
        return this.mesh(parent, new T.CylinderGeometry(top, r, height, n), mat, x, y, h);
    }
    ring(parent: Parent, mat: T.Material, x: number, y: number, h: number, r: number, tube: number) {
        const m = this.mesh(parent, new T.TorusGeometry(r, tube, 7, 40), mat, x, y, h);
        m.rotation.x = -Math.PI / 2;
        return m;
    }
    pipe(parent: Parent, mat: T.Material, path: T.Vector3[], r: number, steps = 32) {
        const curve = new T.CatmullRomCurve3(path);
        return this.mesh(parent, new T.TubeGeometry(curve, steps, r, 8), mat, 0, 0, 0);
    }
    flare(parent: Parent, color: string, x: number, y: number, h: number, size: number, opacity = .6) {
        const mat = new T.SpriteMaterial({ map: this.glow, color, transparent: true, opacity, blending: T.AdditiveBlending, depthWrite: false });
        const sprite = this.place(parent, new T.Sprite(mat), x, y, h);
        sprite.scale.setScalar(size);
        return sprite;
    }
    label(parent: Parent, word: string, x: number, y: number, h: number, w: number, d: number, color = '#fff6db') {
        const map = print(512, 96, g => {
            g.font = '900 76px Arial'; g.textAlign = 'center'; g.textBaseline = 'middle';
            g.fillStyle = color; g.fillText(word, 256, 52, 488);
        });
        const m = this.mesh(parent, new T.PlaneGeometry(w, d), new T.MeshBasicMaterial({ map, transparent: true, depthWrite: false }), x, y, h);
        m.rotation.x = -Math.PI / 2;
        return m;
    }
    // Batch the cabinet, rails and scenery by finish. Moving parts stay independent.
    batch() {
        const buckets = new Map<T.Material, T.BufferGeometry[]>();
        this.fixed.updateMatrixWorld(true);
        this.fixed.traverse(obj => {
            if (!(obj instanceof T.Mesh)) return;
            const key = obj.material;
            if (key.transparent) return;
            const list = buckets.get(key) ?? [];
            const geom = obj.geometry.index ? obj.geometry.toNonIndexed() : obj.geometry;
            list.push(geom.applyMatrix4(obj.matrixWorld));
            if (geom !== obj.geometry) obj.geometry.dispose();
            buckets.set(key, list);
            obj.visible = false;
        });
        for (const [mat, list] of buckets) {
            const geo = mergeGeometries(list);
            this.mesh(this.scene, geo, mat, 0, 0, 0);
            for (const item of list) item.dispose();
        }
        // Keep only unbatched labels and lights in the original hierarchy.
        const removed: T.Mesh[] = [];
        this.fixed.traverse(obj => { if (obj instanceof T.Mesh && !obj.visible) removed.push(obj); });
        for (const mesh of removed) mesh.removeFromParent();
    }
    dispose() {
        const materials = new Set<T.Material>();
        this.scene.traverse(obj => {
            if (obj instanceof T.Mesh || obj instanceof T.Points) obj.geometry.dispose();
            if (obj instanceof T.Mesh || obj instanceof T.Sprite || obj instanceof T.Points) materials.add(obj.material);
            if (obj instanceof T.DirectionalLight) obj.shadow.dispose();
        });
        for (const mat of materials) {
            if ('map' in mat && mat.map instanceof T.Texture) mat.map.dispose();
            mat.dispose();
        }
        this.scene.environment?.dispose();
    }
}

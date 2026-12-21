import * as T from 'three';
import { painted, placed, joined, rod } from '../world/painted.ts';
type V = [number, number, number];
export class Model {
    parts: T.BufferGeometry[] = [];
    add(g: T.BufferGeometry, c: string, at: V, size?: V, turn?: V) {
        this.parts.push(painted(placed(g, at, size, turn), c));
    }
    oval(c: string, at: V, r: V, turn?: V, detail = 0) {
        this.add(new T.DodecahedronGeometry(1, detail), c, at, r, turn);
    }
    block(c: string, at: V, size: V, turn?: V) {
        this.add(new T.BoxGeometry(), c, at, size, turn);
    }
    stick(c: string, a: V, b: V, r: number) {
        this.parts.push(painted(rod(new T.Vector3(...a), new T.Vector3(...b), r), c));
    }
    mesh() {
        return new T.Mesh(joined(this.parts, true), new T.MeshLambertMaterial({ vertexColors: true }));
    }
}

export const seasons = [
    ['#93ca52', '#84bd4b', '#12644d', '#248554', '#54b957'],
    ['#efaf50', '#e69c40', '#91383a', '#e55428', '#ff9927'],
    ['#e7faff', '#cfe9fa', '#206188', '#559bb0', '#ffffff'],
    ['#b2dc68', '#a4d05d', '#376a59', '#ec7192', '#ffb9ab'],
] as const;
export function pine(m: Model, x: number, y: number, z: number, h: number, season = 0) {
    m.block('#774535', [x, y + h * 0.24, z], [h * 0.135, h * 0.48, h * 0.135]);
    for (let j = 0; j < 3; j++)
        m.add(
            new T.CylinderGeometry(0.025, 0.31 - j * 0.052, 0.42, 8),
            seasons[season]![j + 2]!,
            [x, y + h * (0.43 + 0.19 * j), z],
            [h, h, h],
            [0, j * 0.43, 0],
        );
}

export function label(el: HTMLElement, value: string) {
    if (el.textContent !== value) el.textContent = value;
}
export function release(root: T.Object3D) {
    root.traverse((obj) => {
        if (obj instanceof T.Mesh) {
            obj.geometry.dispose();
            obj.material.dispose();
        }
    });
}

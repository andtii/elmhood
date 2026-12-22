import * as T from 'three';
export { Model, seasons, pine } from '../world/model.ts';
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

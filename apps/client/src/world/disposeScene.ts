import * as T from 'three';

export function disposeScene(scene: T.Scene) {
    const materials = new Set<T.Material>();
    scene.traverse(obj => {
        if (obj instanceof T.Mesh || obj instanceof T.Points) obj.geometry.dispose();
        if (obj instanceof T.Mesh || obj instanceof T.Sprite || obj instanceof T.Points) materials.add(obj.material);
        if (obj instanceof T.DirectionalLight) obj.shadow.dispose();
    });
    for (const mat of materials) {
        if ('map' in mat && mat.map instanceof T.Texture) mat.map.dispose();
        mat.dispose();
    }
    scene.environment?.dispose();
}

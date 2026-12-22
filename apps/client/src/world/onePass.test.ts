import { BoxGeometry, DoubleSide, Group, Mesh, MeshBasicMaterial, type MeshBasicMaterialParameters } from 'three';
import { expect, test } from 'vitest';
import { onePass } from './onePass.ts';

test('only see-through panes with two sides that hide nothing are drawn once', () => {
    const root = new Group(), inner = new Group();
    root.add(inner);
    const put = (p: MeshBasicMaterialParameters) => { const m = new MeshBasicMaterial(p); inner.add(new Mesh(new BoxGeometry(), m)); return m; };
    const pane = put({ transparent: true, side: DoubleSide, depthWrite: false }), solid = put({ side: DoubleSide }), jar = put({ transparent: true, side: DoubleSide });
    onePass(root);
    expect([pane, solid, jar].map((m) => m.forceSinglePass)).toEqual([true, false, false]);
});

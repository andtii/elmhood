// Small models put together from three.js' own shapes: each part in one colour (vertex colours, for
// figureMaterial and the like), and all of them in one geometry.
import { Color, CylinderGeometry, Euler, Float32BufferAttribute, Matrix4, Quaternion, Vector3, type BufferGeometry } from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

/** `g` all in one colour, without its texture coordinates. Changes and returns it. */
export function painted(g: BufferGeometry, colour: Color | string): BufferGeometry {
    g.deleteAttribute('uv');
    const c = new Color(colour), n = g.attributes.position.count, a = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; }
    g.setAttribute('color', new Float32BufferAttribute(a, 3));
    return g;
}

type V3 = readonly [number, number, number];
/** `g` scaled, turned (radians about x, y, z) and moved to `at`. Changes and returns it. */
export function placed(g: BufferGeometry, at: V3, scale: V3 = [1, 1, 1], turn: V3 = [0, 0, 0]): BufferGeometry {
    return g.applyMatrix4(new Matrix4().compose(new Vector3(...at), new Quaternion().setFromEuler(new Euler(...turn)), new Vector3(...scale)));
}

/** The parts as one geometry, not indexed (shapes come with different index types); they are used up. `flat`: each triangle its own normal. */
export function joined(parts: readonly BufferGeometry[], flat = false): BufferGeometry {
    const g = mergeGeometries(parts.map((p) => (p.index ? p.toNonIndexed() : p)))!;
    if (flat) g.computeVertexNormals();
    for (const p of parts) p.dispose();
    return g;
}

/** A thin rod from a to b. */
export function rod(a: Vector3, b: Vector3, r: number, segments = 5): BufferGeometry {
    const d = b.clone().sub(a), l = d.length();
    return new CylinderGeometry(r, r, l, segments).applyQuaternion(new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), d.divideScalar(l))).translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2);
}

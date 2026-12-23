// The builder every hand-made building and yard is written with: the same numbers as lists grown one by one gave, bit
// for bit, though its arrays are used again by the next one.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Color, type BufferGeometry } from 'three';
import { MeshBuilder, type FacadeVertex, type V3 } from './mesh-builder.ts';

/** Numbers that are the same every time. */
const numbers = (seed: number) => () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 2 ** 32; };
type Lists = { pos: number[]; col: number[]; fa: number[]; fb: number[] };

/** Draws `n` triangles in `m` and, as plain lists, what must be in it: wound to face `outward`, zeros where there is no facade. */
function draw(m: MeshBuilder, n: number, seed: number): Lists {
  const r = numbers(seed), to: Lists = { pos: [], col: [], fa: [], fb: [] }, p = (): V3 => [r() * 9 - 4, r() * 9, r() * 9 - 4];
  for (let i = 0; i < n; i++) {
    const v = [p(), p(), p()], c = new Color().setRGB(r(), r() * 3, r()), out: V3 | undefined = i % 3 ? p() : undefined;
    const f = [0, 1, 2].map((): FacadeVertex | undefined => i % 4 === 1 ? [r(), r(), r(), r(), Math.floor(r() * 14), r(), r(), r() * 900] : undefined);
    m.tri(v[0], v[1], v[2], c, out, f[0], f[1], f[2]);
    const [a, b, d] = v, u = b.map((x, k) => x - a[k]), w = d.map((x, k) => x - a[k]), nrm = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]];
    const turn = !!out && nrm[0] * out[0] + nrm[1] * out[1] + nrm[2] * out[2] < 0;
    for (const k of turn ? [0, 2, 1] : [0, 1, 2]) { const q = f[k] ?? [0, 0, 0, 0, 0, 0, 0, 0]; to.pos.push(...v[k]); to.col.push(c.r, c.g, c.b); to.fa.push(...q.slice(0, 4)); to.fb.push(...q.slice(4)); }
  }
  return to;
}
const inIt = (m: MeshBuilder): Lists => ({ pos: [...m.pos], col: [...m.col], fa: [...m.fa], fb: [...m.fb] });
const bytes = (g: BufferGeometry) => [...Object.entries(g.attributes).map(([k, a]) => [k, [...a.array]]), [...g.index!.array], g.userData];

test('what is drawn is in it, number for number, however far it has grown', () => {
  for (const n of [0, 1, 21, 22, 300, 5000]) { const m = new MeshBuilder(), want = draw(m, n, n + 1); assert.deepEqual(inIt(m), want); assert.equal(m.triangles, n); }
});

test('builders side by side keep to their own, and so does what one has made when others use its arrays again', () => {
  const a = new MeshBuilder(), b = new MeshBuilder(), first = draw(a, 700, 3), second = draw(b, 900, 4);
  assert.deepEqual(inIt(a), first);
  const solid = a.trimesh(), made = a.geometry(), before = structuredClone(bytes(made).slice(0, -1)), box = solid.vertices.slice();
  assert.equal(a.triangles, 0);
  // the same builder again, and new ones, while one is made in parts
  const parts = b.geometryParts(); parts.next();
  const again = draw(a, 650, 5), other = new MeshBuilder(), third = draw(other, 950, 6);
  let r = parts.next(); while (!r.done) r = parts.next();
  assert.deepEqual(inIt(a), again); assert.deepEqual(inIt(other), third);
  assert.deepEqual(bytes(made).slice(0, -1), before); assert.deepEqual(solid.vertices, box);
  const alone = new MeshBuilder(); alone.append(second);
  assert.deepEqual(bytes(r.value), bytes(alone.geometry()));
});

test('another builder is put after it, its round corners too', () => {
  const a = new MeshBuilder(), b = new MeshBuilder(), one = draw(a, 40, 7), two = draw(b, 50, 8);
  b.round(10, [0, 0, 0]);
  a.append(b);
  for (const k of ['pos', 'col', 'fa', 'fb'] as const) assert.deepEqual([...a[k]], [...one[k], ...two[k]]);
  assert.deepEqual([...a.soft.keys()], [...b.soft.keys()].map((v) => v + 120));
  assert.deepEqual(inIt(b), two);
});

test('nobody writes into its lists from outside but in place', () => {
  const m = new MeshBuilder();
  draw(m, 2, 9);
  m.col[0] = 0.5;
  assert.equal(m.col[0], 0.5);
  // @ts-expect-error a triangle goes in with tri, quad or append
  assert.equal(m.pos.push, undefined);
});

import { describe, expect, it } from 'vitest';
import { Bone, Matrix4, ShaderLib, Vector3, type SkinnedMesh } from 'three';
import { DEFAULT_LOOK } from './look.ts';
import { BONES, FigureSkeleton, FIGURES, newPicture } from './bones.ts';
import { buildFigure, FB } from './figure.ts';
import { oneBone } from './material.ts';

/** Where the graphics card puts a vertex (skinning_vertex.glsl): the matrix its index points out. */
const drawnAt = (mesh: SkinnedMesh, i: number) => {
    const { position, skinIndex } = mesh.geometry.attributes, data = mesh.skeleton.boneTexture!.image.data as Float32Array;
    return new Vector3().fromBufferAttribute(position, i).applyMatrix4(new Matrix4().fromArray(data, skinIndex.getX(i) * 16));
};
/** The first vertex that hangs on a bone. */
const vertexOf = (mesh: SkinnedMesh, bone: number) => { const a = mesh.geometry.attributes.skinIndex, first = (mesh.skeleton as FigureSkeleton).first; for (let i = 0; i < a.count; i++) if (a.getX(i) === first + bone) return i; throw new Error('none'); };

describe("the figures' bones", () => {
    it('lie in one texture, and each figure is drawn by its own', () => {
        const two = [buildFigure(DEFAULT_LOOK), buildFigure(DEFAULT_LOOK, true)].map((f) => f.mesh);
        expect(two[0]!.skeleton.boneTexture).toBe(two[1]!.skeleton.boneTexture);
        two.forEach((m, i) => {
            m.position.set(10 * i, 0, 3);
            m.skeleton.bones[FB.handR]!.position.y += 0.5;
            m.updateMatrixWorld(true);
        });
        newPicture();
        for (const m of two) m.skeleton.update();
        two.forEach((m, i) => {
            const v = vertexOf(m, FB.handR), w = vertexOf(m, FB.legL), rest = (k: number) => new Vector3().fromBufferAttribute(m.geometry.attributes.position, k);
            expect(drawnAt(m, v).distanceTo(rest(v).add(new Vector3(10 * i, 0.5, 3)))).toBeLessThan(1e-5);
            expect(drawnAt(m, w).distanceTo(rest(w).add(new Vector3(10 * i, 0, 3)))).toBeLessThan(1e-5);
            m.skeleton.dispose();
        });
    });

    it('are sent once a picture, whoever is asked for and in what order', () => {
        const s = Array.from({ length: 5 }, () => new FigureSkeleton([new Bone()])), tex = s[0]!.boneTexture!;
        const sent = (f: () => void) => { const was = tex.version; f(); return tex.version - was; };
        const x = (i: number) => s[i]!.boneMatrices![12], go = (d: number) => s.forEach((k, i) => { k.bones[0]!.position.x = d + i; k.bones[0]!.updateMatrixWorld(true); });
        newPicture(); go(1);
        expect(sent(() => s.forEach((k) => k.update()))).toBe(1);
        // only one of them in sight, then everybody: nobody is drawn where they were
        newPicture(); go(20);
        expect(sent(() => s[2]!.update())).toBe(1);
        newPicture(); go(30);
        expect(sent(() => [4, 0, 2].forEach((i) => s[i]!.update()))).toBe(1);
        expect([0, 1, 2, 3, 4].map(x)).toEqual([30, 31, 32, 33, 34]);
        // drawn again without a new frame (the overlay's test, the wardrobe)
        go(40);
        expect(sent(() => [4, 0, 2].forEach((i) => s[i]!.update()))).toBe(1);
        expect(x(0)).toBe(40);
        s.forEach((k) => k.dispose());
    });

    it('a row is used again, and a texture more is made when one is full', () => {
        const many = Array.from({ length: FIGURES + 1 }, () => new FigureSkeleton([new Bone()]));
        expect(new Set(many.map((s) => s.boneTexture)).size).toBe(2);
        const on = (t: unknown) => many.filter((s) => s.boneTexture === t).map((s) => s.first);
        for (const t of new Set(many.map((s) => s.boneTexture))) expect(new Set(on(t)).size).toBe(on(t).length);
        const { first, boneTexture } = many[7]!;
        many[7]!.dispose(); many[7]!.dispose();
        const next = [new FigureSkeleton([new Bone()]), new FigureSkeleton([new Bone()])];
        expect([next[0]!.first, next[0]!.boneTexture]).toEqual([first, boneTexture]);
        expect(next[1]!.first === first && next[1]!.boneTexture === boneTexture).toBe(false);
        expect(first % BONES).toBe(0);
        for (const s of [...many, ...next]) s.dispose();
    });
});

describe('one bone a vertex', () => {
    it('is how every figure is built, and the shader reads that one only', () => {
        const { mesh } = buildFigure(DEFAULT_LOOK), w = mesh.geometry.attributes.skinWeight;
        for (let i = 0; i < w.count; i++) expect([w.getX(i), w.getY(i) + w.getZ(i) + w.getW(i)]).toEqual([1, 0]);
        for (const { vertexShader } of [ShaderLib.toon, ShaderLib.depth]) {
            const s = oneBone(vertexShader);
            expect(s.match(/boneMatX \*/g)).toHaveLength(2);
            expect(s).not.toMatch(/<skin(base|normal|ning)_vertex>/);
        }
        mesh.skeleton.dispose();
    });
});

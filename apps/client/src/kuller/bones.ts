// Every figure's bones in one small texture. three.js gives each skeleton a texture of its own and
// sends it when its figure is drawn, in the middle of the picture; a tablet's graphics card has to put
// away what it has drawn so far and fetch it back for each. Here all figures' are sent at once.
import { DataTexture, FloatType, Matrix4, RGBAFormat, Skeleton, type Bone } from 'three';

/** Bones a figure may have (a row of the texture: four texels each), and figures to a texture. */
export const BONES = 16, FIGURES = 64;

const at = new Matrix4();

type Page = { texture: DataTexture; data: Float32Array<ArrayBuffer>; free: number[]; on: Set<FigureSkeleton>; /** the picture its rows are for */ picture: number };
const pages: Page[] = [];
let picture = 0;

/** A new picture is about to be drawn (once a frame, sky/Environment.tsx). */
export function newPicture() { picture++; }

/** A page with room: one for the whole town, more only past FIGURES figures. */
function room(): Page {
    let p = pages.find((p) => p.free.length);
    if (!p) {
        const data = new Float32Array(FIGURES * BONES * 16);
        pages.push(p = { data, texture: new DataTexture(data, BONES * 4, FIGURES, RGBAFormat, FloatType), free: Array.from({ length: FIGURES }, (_, i) => FIGURES - 1 - i), on: new Set(), picture: -1 });
    }
    return p;
}

/** A skeleton with its matrices in a row of the shared texture. Its mesh's skinIndex counts from `first`:
 *  so three's own arithmetic in the page (applyBoneTransform, a ray at a figure) would read the wrong
 *  bone. Whoever makes a figure disposes it, or its row is never free. */
export class FigureSkeleton extends Skeleton {
    /** The number of its first bone in the texture. */
    readonly first: number;
    private page: Page | null;
    /** the picture it was last asked about for */
    private asked = -1;

    constructor(bones: Bone[]) {
        if (bones.length > BONES) throw new Error(`a figure has at most ${BONES} bones`);
        super(bones);
        const page = this.page = room(), row = page.free.pop()!;
        this.first = row * BONES;
        this.boneMatrices = page.data.subarray(this.first * 16, (this.first + BONES) * 16);
        this.boneTexture = page.texture;
        page.on.add(this);
    }
    /** three.js asks for each figure, the ones out of sight that throw a shadow after others are
     *  drawn already: the first one asked about writes everybody's, so the texture is sent once.
     *  (Asked again for the same picture: somebody draws more often than the game does.) */
    override update() {
        const page = this.page;
        if (!page) return;
        if (this.asked === picture) newPicture();
        if (page.picture !== picture) {
            for (const s of page.on) s.write();
            page.picture = picture;
            page.texture.needsUpdate = true;
        }
        this.asked = picture;
    }
    private write() {
        for (let i = 0; i < this.bones.length; i++) at.multiplyMatrices(this.bones[i]!.matrixWorld, this.boneInverses[i]!).toArray(this.boneMatrices!, i * 16);
    }
    /** Gives its row back; the texture is the others' too, and stays. */
    override dispose() {
        this.page?.free.push(this.first / BONES);
        this.page?.on.delete(this);
        this.page = null;
    }
}

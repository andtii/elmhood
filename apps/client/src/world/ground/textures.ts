// The detail textures shared by all tiles' ground, and the sky's clouds (what is in them: pixels.ts), made once. Making
// them takes longer than a frame by far, so a worker does it: until they come the ground is drawn
// with an even grey, the mean of what they hold. Without a worker they are made on the spot.
import { DataTexture, RepeatWrapping, LinearMipmapLinearFilter, LinearFilter, RGBAFormat, UnsignedByteType } from 'three';
import { BALLAST_SIZE, CLOUD_SIZE, DETAIL_SIZE, MACRO_SIZE, SNOW_SIZE, ballastPixels, cloudPixels, detailPixels, macroPixels, snowPixels } from './pixels.ts';

export { BALLAST_PERIOD, DETAIL_PERIOD } from './pixels.ts';

type Pixels = Uint8Array<ArrayBuffer>;
const GREY = new Uint8Array([128, 128, 128, 128]);

class Shared {
    private texture: DataTexture | undefined;
    constructor(private make: () => Pixels, private size: number, private anisotropy = 8) {}
    get(): DataTexture {
        if (!this.texture) {
            const t = this.texture = new DataTexture(GREY, 1, 1, RGBAFormat, UnsignedByteType);
            t.wrapS = t.wrapT = RepeatWrapping;
            t.magFilter = LinearFilter;
            t.minFilter = LinearMipmapLinearFilter;
            t.generateMipmaps = true;
            t.anisotropy = this.anisotropy;
            t.needsUpdate = true;
            makeTextures();
            if (!asked) this.fill();
        }
        return this.texture;
    }
    fill(data = this.make()) {
        const t = this.get();
        if (t.image.width === this.size) return;
        t.dispose();   // its place on the graphics card has the grey one's size
        t.image = { data, width: this.size, height: this.size };
        t.needsUpdate = true;
    }
}

let asked: Worker | null = null;
const detail = new Shared(detailPixels, DETAIL_SIZE), macro = new Shared(macroPixels, MACRO_SIZE), clouds = new Shared(cloudPixels, CLOUD_SIZE, 1), ballast = new Shared(ballastPixels, BALLAST_SIZE), snow = new Shared(snowPixels, SNOW_SIZE, 2);

const all = { clouds, macro, detail, ballast, snow };

export const detailTexture = () => detail.get();
export const macroTexture = () => macro.get();
export const ballastTexture = () => ballast.get();
/** The drifts in snow (sky/worldShading.ts, where SNOW_DRIFTS is defined). */
export const snowTexture = () => snow.get();
/** The clouds' (sky/dome.ts): until it comes a clear sky has none. */
export const cloudTexture = () => clouds.get();

/** Has them made in a worker, the first time one is asked for or as soon as there will be ground to draw. */
export function makeTextures() {
    if (asked || typeof Worker === 'undefined') return;
    let worker: Worker;
    try {
        worker = new Worker(new URL('./textures.worker.ts', import.meta.url), { type: 'module', name: 'textures' });
    } catch { return; }
    asked = worker;
    let left = Object.keys(all).length;
    worker.onmessage = ({ data: { of, pixels } }: MessageEvent<{ of: keyof typeof all; pixels: Pixels }>) => {
        all[of].fill(pixels);
        if (!--left) worker.terminate();
    };
    worker.onerror = (e) => {   // it didn't start
        console.warn(`no texture worker: ${e.message}`);
        for (const t of Object.values(all)) t.fill();
    };
}

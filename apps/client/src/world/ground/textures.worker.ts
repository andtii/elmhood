// Makes the ground textures' and the clouds' pixels (pixels.ts) beside the game, each sent as it is done; asked by textures.ts.
import { ballastPixels, cloudPixels, detailPixels, macroPixels, snowPixels } from './pixels.ts';

// (the sky is seen before the ground)
for (const [of, make] of Object.entries({ clouds: cloudPixels, macro: macroPixels, detail: detailPixels, ballast: ballastPixels, snow: snowPixels })) {
    const pixels = make();
    (self as unknown as { postMessage(m: unknown, transfer: Transferable[]): void }).postMessage({ of, pixels }, [pixels.buffer]);
}

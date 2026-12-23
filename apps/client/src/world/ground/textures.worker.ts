// Makes the ground textures' and the clouds' pixels (pixels.ts) beside the game; asked by textures.ts.
import { cloudPixels, detailPixels, macroPixels } from './pixels.ts';

const clouds = cloudPixels(), macro = macroPixels(), detail = detailPixels();
(self as unknown as { postMessage(m: unknown, transfer: Transferable[]): void }).postMessage({ detail, macro, clouds }, [detail.buffer, macro.buffer, clouds.buffer]);

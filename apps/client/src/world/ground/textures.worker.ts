// Makes the ground textures' and the clouds' pixels (pixels.ts) beside the game; asked by textures.ts.
import { ballastPixels, cloudPixels, detailPixels, macroPixels, snowPixels } from './pixels.ts';

const clouds = cloudPixels(), macro = macroPixels(), detail = detailPixels(), ballast = ballastPixels(), snow = snowPixels();
(self as unknown as { postMessage(m: unknown, transfer: Transferable[]): void }).postMessage({ detail, macro, clouds, ballast, snow }, [detail.buffer, macro.buffer, clouds.buffer, ballast.buffer, snow.buffer]);

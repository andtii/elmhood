// Makes the ground textures' pixels (pixels.ts) beside the game; asked by textures.ts.
import { detailPixels, macroPixels } from './pixels.ts';

const detail = detailPixels(), macro = macroPixels();
(self as unknown as { postMessage(m: unknown, transfer: Transferable[]): void }).postMessage({ detail, macro }, [detail.buffer, macro.buffer]);

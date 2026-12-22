import { paintSlab } from './pour.ts';
import type { Park } from './park.ts';

self.onmessage = ({ data }: MessageEvent<Park>) => {
    const canvas = new OffscreenCanvas(1, 1);
    paintSlab(canvas, data);
    const image = canvas.transferToImageBitmap();
    self.postMessage(image, { transfer: [image] });
};

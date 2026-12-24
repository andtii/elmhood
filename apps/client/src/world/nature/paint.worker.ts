// Paints the plants' pictures off the page's thread (paint.ts), the leaves first: each is sent as soon as it is done.
import { PICTURES, type Picture } from './paint.ts';

for (const name of Object.keys(PICTURES) as Picture[]) {
    const canvas = new OffscreenCanvas(1, 1);
    PICTURES[name].paint(canvas);
    const image = canvas.transferToImageBitmap();
    self.postMessage({ name, image }, { transfer: [image] });
}
self.postMessage(null);

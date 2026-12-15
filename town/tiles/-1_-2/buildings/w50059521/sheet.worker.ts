// Paints Lokstallarna's sign sheet off the page (sheetPaint.ts) and hands the picture back, upside down
// as WebGL wants it (an ImageBitmap isn't flipped on upload): `{ bitmap }`, or `{ error }`.
import { paintRows, SHEET_RH, SHEET_W, type SheetLine } from './sheetPaint.ts';

self.onmessage = async (e: MessageEvent<{ lines: SheetLine[] }>) => {
    try {
        const { lines } = e.data;
        const cv = new OffscreenCanvas(SHEET_W, SHEET_RH * lines.length);
        const g = cv.getContext('2d');
        if (!g) throw new Error('no 2d context');
        paintRows(g, lines, 0, lines.length);
        const bitmap = await createImageBitmap(cv, { imageOrientation: 'flipY' });
        (self as unknown as Worker).postMessage({ bitmap }, [bitmap]);
    } catch (err) {
        (self as unknown as Worker).postMessage({ error: String(err) });
    }
};

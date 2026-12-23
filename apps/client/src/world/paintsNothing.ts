// For tests: import it first where what is under test paints its textures on canvases as it is imported (a tile's plants and
// ground), and only what is made besides them matters. The page of the tests has no canvas to paint on.
const noop = (): unknown => ctx;
const ctx: unknown = new Proxy({}, {
    get: (_, k) => k === 'getImageData' || k === 'createImageData'
        ? (_x: number, _y: number, w = 1, h = 1) => ({ data: new Uint8ClampedArray(Math.max(1, w * h * 4)), width: w, height: h })
        : k === 'measureText' ? () => ({ width: 1 }) : noop,
    set: () => true,
});
HTMLCanvasElement.prototype.getContext = (() => ctx) as unknown as HTMLCanvasElement['getContext'];

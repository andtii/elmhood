// The physics engine's first step takes a phone about 0.3 s on the page, an empty world too: Chromium compiles each of the
// engine's functions the first time it is called. It keeps what it has compiled for every copy of the same WebAssembly in
// the page and its workers, for as long as one of them has it. So a worker takes that step while the title screen stands,
// and the page's own finds it done (measured: 280 ms and 2 ms). Only for Chromium: nothing says the others share.
let worker: Worker | null = null;

/** Has the engine in `bytes` take its first step in a worker, once. */
export function warmPhysics(bytes: ArrayBuffer): void {
    if (worker || typeof Worker === 'undefined' || !('userAgentData' in navigator)) return;
    try {
        worker = new Worker(new URL('./physics.worker.ts', import.meta.url), { type: 'module', name: 'physics' });
    } catch { return; }
    worker.onerror = (e) => { e.preventDefault(); physicsSteps(); };   // (then the page compiles it, as any other browser does)
    worker.postMessage(bytes);
}

/** The page's own engine has taken its first step: the worker's is needed no more. */
export function physicsSteps(): void { worker?.terminate(); worker = null; }

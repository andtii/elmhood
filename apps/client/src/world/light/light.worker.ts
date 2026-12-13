// The worker that makes light cells (lightJob.ts) while the game goes on; asked by lightWorker.ts.
import { buffersOfLight, lakeWindow, workLight, type LightJob } from './lightJob.ts';

type Scope = { onmessage: ((e: MessageEvent<{ n: number; job: LightJob; field?: { url: string; tx: number; ty: number } }>) => void) | null; postMessage(m: unknown, transfer?: Transferable[]): void };
const scope = self as unknown as Scope;

scope.onmessage = ({ data: { n, job, field } }) => {
    // a town tile's lake field (water/townLakes.ts)
    if (field) {
        lakeWindow(field.url, field.tx, field.ty).then((win) => scope.postMessage({ n, win }, [win.buffer]), (e) => scope.postMessage({ n, error: String(e) }));
        return;
    }
    workLight(job).then(
        (cell) => scope.postMessage({ n, cell }, buffersOfLight(cell)),
        (e) => scope.postMessage({ n, error: String(e instanceof Error ? e.message : e) }),
    );
};

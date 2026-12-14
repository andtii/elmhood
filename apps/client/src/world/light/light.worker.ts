// The worker that makes light cells (lightJob.ts) while the game goes on; asked by lightWorker.ts.
import { buffersOfLight, workLakes, workLight, type LakeJob, type LightJob } from './lightJob.ts';

type Scope = { onmessage: ((e: MessageEvent<{ n: number; job: LightJob; lakes?: LakeJob }>) => void) | null; postMessage(m: unknown, transfer?: Transferable[]): void };
const scope = self as unknown as Scope;

scope.onmessage = ({ data: { n, job, lakes } }) => {
    // a town tile's ground with its lakes (water/townWater.ts)
    if (lakes) {
        workLakes(lakes).then((got) => scope.postMessage({ n, got }, got ? [got.heights.buffer, got.shore.buffer] : []), (e) => scope.postMessage({ n, error: String(e) }));
        return;
    }
    workLight(job).then(
        (cell) => scope.postMessage({ n, cell }, buffersOfLight(cell)),
        (e) => scope.postMessage({ n, error: String(e instanceof Error ? e.message : e) }),
    );
};

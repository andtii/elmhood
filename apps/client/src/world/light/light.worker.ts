// The worker that makes light cells (lightJob.ts) while the game goes on; asked by lightWorker.ts.
import { buffersOfLight, workLight, type LightJob } from './lightJob.ts';

type Scope = { onmessage: ((e: MessageEvent<{ n: number; job: LightJob }>) => void) | null; postMessage(m: unknown, transfer?: Transferable[]): void };
const scope = self as unknown as Scope;

scope.onmessage = ({ data: { n, job } }) => {
    workLight(job).then(
        (cell) => scope.postMessage({ n, cell }, buffersOfLight(cell)),
        (e) => scope.postMessage({ n, error: String(e instanceof Error ? e.message : e) }),
    );
};

// The worker that makes mid blocks (work.ts) while the game goes on; asked by midWorker.ts.
import { buffersOfMid, workMid, type MidJob } from './work.ts';

type Scope = { onmessage: ((e: MessageEvent<{ n: number; job: MidJob }>) => void) | null; postMessage(m: unknown, transfer?: Transferable[]): void };
const scope = self as unknown as Scope;

scope.onmessage = ({ data: { n, job } }) => {
    workMid(job).then(
        (work) => scope.postMessage({ n, work }, buffersOfMid(work)),
        (e) => scope.postMessage({ n, error: String(e instanceof Error ? e.message : e) }),
    );
};

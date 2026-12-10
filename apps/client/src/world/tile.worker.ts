// The worker that makes tiles (tileWork.ts) while the game goes on; asked by tileWorker.ts.
import { buffersOfWork, workTile, type TileJob } from './tileWork.ts';

type Scope = { onmessage: ((e: MessageEvent<{ n: number; job: TileJob }>) => void) | null; postMessage(m: unknown, transfer?: Transferable[]): void };
const scope = self as unknown as Scope;

scope.onmessage = ({ data: { n, job } }) => {
    try {
        const work = workTile(job);
        scope.postMessage({ n, work }, buffersOfWork(work));
    } catch (e) {
        scope.postMessage({ n, error: String(e instanceof Error ? e.stack : e) });
    }
};

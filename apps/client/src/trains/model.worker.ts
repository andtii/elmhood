// The worker that makes the trains' models (makeModel.ts) while the game goes on; asked by modelWorker.ts.
import { buffersOf, makeModel, type Part } from './makeModel.ts';

type Scope = { onmessage: ((e: MessageEvent<Part>) => void) | null; postMessage(m: unknown, transfer?: Transferable[]): void };
const scope = self as unknown as Scope;

scope.onmessage = ({ data: part }) => {
    try {
        const work = makeModel(part);
        scope.postMessage({ part, work }, buffersOf(work));
    } catch (e) {
        scope.postMessage({ part, error: String(e instanceof Error ? e.stack : e) });
    }
};

// The worker that makes the insides of the trains (makeRoom.ts) while the game goes on; asked by roomWorker.ts.
import { buffersOf, makeRoom } from './makeRoom.ts';
import type { Room } from './rooms.ts';

type Scope = { onmessage: ((e: MessageEvent<Room>) => void) | null; postMessage(m: unknown, transfer?: Transferable[]): void };
const scope = self as unknown as Scope;

scope.onmessage = ({ data: room }) => {
    try {
        const work = makeRoom(room);
        scope.postMessage({ room, work }, buffersOf(work));
    } catch (e) {
        scope.postMessage({ room, error: String(e instanceof Error ? e.stack : e) });
    }
};

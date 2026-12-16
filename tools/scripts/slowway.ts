// A slower way to a game server on this computer, for a load test (`pnpm load --way 300`): everything
// either side sends is held 0..`most` ms, its order kept, as a network with a queue would.
import { connect, createServer, type Socket } from 'node:net';

/** Passes connections on to `port`; the port it listens at. */
export function slowWay(port: number, most: number): Promise<{ port: number; close(): void }> {
    const pass = (from: Socket, to: Socket) => {
        let last = 0;
        const later = (f: () => void) => {
            last = Math.max(last, performance.now() + Math.random() * most);
            setTimeout(f, last - performance.now());
        };
        from.on('data', (d) => later(() => { if (to.writable) to.write(d); }));
        from.on('end', () => later(() => to.end()));
        from.on('error', () => to.destroy());
    };
    const server = createServer((a) => { const b = connect(port, '127.0.0.1'); pass(a, b); pass(b, a); });
    return new Promise((ok) => server.listen(0, '127.0.0.1', () => ok({ port: (server.address() as { port: number }).port, close: () => server.close() })));
}

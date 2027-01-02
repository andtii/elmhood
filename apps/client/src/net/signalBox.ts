// Voice signals from other players, on their way to the voice chat (voice/mesh.ts). The voice chat comes
// a while after we are in (Rest.tsx), and those already there call us at once: what comes before it
// listens is kept and handed over in order when it does. Dropped, the caller would wait for its
// call to time out (VOICE.callTimeout), and nobody would hear us until then. Pure, tested.

/** At most this many are kept, the latest: a page that never gets a voice chat doesn't gather them for ever. */
export const KEPT = 200;

type Listener = (from: number, data: string) => void;

export class SignalBox {
    private early: [number, string][] = [];
    private listener: Listener | null = null;

    constructor(readonly send: (to: number, data: string) => void) {}

    /** Called with each relayed signal, and with from = -1 when our id changes (drop every call). */
    set onSignal(f: Listener | null) {
        this.listener = f;
        if (f) for (const [from, data] of this.early.splice(0)) f(from, data);
    }

    take(from: number, data: string) {
        if (this.listener) { this.listener(from, data); return; }
        if (from < 0) { this.early = []; return; }   // a new id: those calls were to the old one
        this.early.push([from, data]);
        if (this.early.length > KEPT) this.early.shift();
    }
}

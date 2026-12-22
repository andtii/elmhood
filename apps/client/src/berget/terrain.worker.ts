// The mountain is unpacked here (mountain.ts), beside the page, so the loading screen and the music run on.
// When its file can't be had, or the browser can't open it, it is worked out on the spot instead: the
// same mountain, but that takes a tablet a minute.
import { bake, type Baked } from './bake.ts';
import { unpackMountain } from './mountain.ts';
const send = postMessage as (m: unknown, t?: Transferable[]) => void;

async function fetched(url: string): Promise<Baked> {
    const r = await fetch(url); if (!r.ok || !r.body) throw new Error(`mountain: ${r.status}`);
    const all = Number(r.headers.get('content-length')) || 2.7e6, from = r.body.getReader(), got: Uint8Array<ArrayBuffer>[] = []; let n = 0;
    for (;;) { const { done, value } = await from.read(); if (done) break; got.push(value); n += value.length; send({ part: Math.min(0.85, (n / all) * 0.85) }); }
    // (a server may have opened it on the way)
    const packed = got[0]?.[0] === 0x1f && got[0][1] === 0x8b, b = new Blob(got), open = packed ? new Response(b.stream().pipeThrough(new DecompressionStream('gzip'))) : new Response(b);
    const a = new Uint8Array(await open.arrayBuffer()); send({ part: 0.9 }); return unpackMountain(a);
}
onmessage = async (e: MessageEvent<string>) => {
    let b: Baked;
    try { b = await fetched(e.data); } catch (err) { console.warn('the mountain is worked out here:', err); b = bake((part) => send({ part })); }
    send({ baked: b }, [b.field.h.buffer, b.field.piste.buffer, b.lie.buffer, b.kind.buffer, b.far.pos.buffer, b.far.nor.buffer, b.far.idx.buffer, b.bumps.buffer, b.grain.buffer] as Transferable[]);
};

// How many have found the way here, and which of them the player was: asked for as one comes out on the beach, and only then
// (packages/protocol/src/found.ts). Without accounts, or without the network, nothing is said of it.
import { signal } from 'sigx';
import { FOUND_PATH, type FoundReply } from '@elmhood/protocol';

/** 0: not known */
export const found = signal({ count: 0, mine: 0 });

export async function arrived(): Promise<void> {
    try {
        const r = await fetch(FOUND_PATH, { method: 'POST', credentials: 'same-origin', headers: { 'content-type': 'application/json' }, body: '{}' });
        const b = r.ok ? await r.json() as Partial<FoundReply> : null;
        if (b && Number.isInteger(b.count) && Number.isInteger(b.mine)) { found.count = b.count!; found.mine = b.mine!; }
    } catch { /* no sign, then */ }
}

/** The sign's lines. */
export const foundLines = (count: number, mine: number): [string, string, string] => [
    'Hit har', `${count}`, `spelare hittat${mine > 0 ? ` · du var nr ${mine}` : ''}`,
];

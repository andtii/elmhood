// The key that does what a button or a hint says, as one plays now: a key's name, the hand controller's button, or
// nothing where one taps the button itself (input/playing.ts). Every hint in the town names its key with this.
import { PAD_OF, type Shown } from '../input/names.ts';
import { btn, hands } from '../input/playing.ts';

/** What stands on it; '' for nothing. `pad`: the controller's button, where it isn't the key's usual one (null: none does it). */
export function keyName(k: string, pad: Shown | null | undefined = PAD_OF[k]): string {
    const by = hands();
    return by === 'keys' ? k : by === 'pad' && pad ? btn(pad) : '';
}
/** The same in a line of text: " (X)". */
export const keyText = (k: string, pad?: Shown | null) => { const n = keyName(k, pad); return n && ` (${n})`; };

export function Key(p: { k: string; pad?: Shown | null }) {
    const n = keyName(p.k, p.pad);
    return n ? <kbd class={hands() === 'pad' ? 'pad-key' : ''} data-k={p.k}>{n}</kbd> : null;
}

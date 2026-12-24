// A prompt's button (zone E): an icon, what it does and its key. A tap on it is nobody else's. Whether the
// place is free: promptFree.ts. A prompt with several buttons puts them in a box of its own.
import { Key } from '../hud/Key.tsx';
import type { Shown } from '../input/names.ts';
import { Icon, type IconName } from './icons.tsx';

const stop = (e: Event) => e.stopPropagation();

/** `k`: the key that does the same, shown where there is a keyboard, or a controller's button for it (Key.tsx; `pad`: another than the usual). `data`: attributes the browser check finds it by. */
export function PromptButton(p: { text: unknown; press: () => void; k?: string; pad?: Shown | null; icon?: IconName; cls?: string; data?: Record<`data-${string}`, string> }) {
    return (
        <button class={p.cls ? `chat-prompt ${p.cls}` : 'chat-prompt'} data-k={p.k ?? ''} {...p.data} onClick={p.press} onPointerDown={stop}>
            {p.icon && <Icon name={p.icon} />}<span>{p.text}</span>{(p.k || p.pad) && <Key k={p.k ?? ''} pad={p.pad} />}
        </button>
    );
}

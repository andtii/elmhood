// Jump-to-address box: press Enter or / to open, type, arrows + Enter to go.
import { component } from 'sigx';
import { loadIndex, search, type Hit } from './index.ts';
import { teleport } from '../state.ts';

export const Search = component((ctx) => {
    const st = ctx.signal({ open: false, q: '', sel: 0, results: [] as Hit[] });
    let all: Hit[] = [];
    let input: HTMLInputElement | null = null;

    const open = () => {
        st.open = true; st.q = ''; st.results = []; st.sel = 0;
        document.exitPointerLock?.();
        loadIndex().then((h) => { all = h; });
        setTimeout(() => input?.focus(), 0);
    };
    const close = () => { st.open = false; };
    const go = (h: Hit | undefined) => {
        if (!h) return;
        teleport(h.x, h.z, h.yaw);
        const url = new URL(location.href);
        url.searchParams.set('at', h.label);
        history.replaceState(null, '', url);
        close();
    };

    const onKey = (e: KeyboardEvent) => {
        if (st.open) return;
        if ((e.key === 'Enter' || e.key === '/') && !(e.target instanceof HTMLInputElement)) { e.preventDefault(); open(); }
    };
    window.addEventListener('keydown', onKey);
    ctx.onUnmounted(() => window.removeEventListener('keydown', onKey));

    const onInput = (e: Event) => {
        st.q = (e.target as HTMLInputElement).value;
        st.results = search(all, st.q);
        st.sel = 0;
    };
    const onInputKey = (e: KeyboardEvent) => {
        e.stopPropagation(); // don't walk while typing
        if (e.key === 'Escape') close();
        else if (e.key === 'ArrowDown') { e.preventDefault(); st.sel = Math.min(st.sel + 1, st.results.length - 1); }
        else if (e.key === 'ArrowUp') { e.preventDefault(); st.sel = Math.max(st.sel - 1, 0); }
        else if (e.key === 'Enter') go(st.results[st.sel]);
    };

    return () => (
        <>
            {!st.open && <button class="search-btn" onClick={open}>🔍 Go to address <kbd>Enter</kbd></button>}
            {st.open && (
                <div class="search">
                    <input
                        ref={(el: HTMLInputElement) => { input = el; }}
                        placeholder="Address, street or place…"
                        value={st.q}
                        onInput={onInput}
                        onKeydown={onInputKey}
                        onKeyup={(e: KeyboardEvent) => e.stopPropagation()}
                        onBlur={() => setTimeout(close, 150)}
                    />
                    <ul>
                        {st.results.map((h, i) => (
                            <li class={i === st.sel ? 'sel' : ''} onMousedown={() => go(h)}>
                                <span>{h.label}</span><small>{h.detail}</small>
                            </li>
                        ))}
                        {st.q && !st.results.length && <li class="none">No match</li>}
                    </ul>
                </div>
            )}
        </>
    );
});

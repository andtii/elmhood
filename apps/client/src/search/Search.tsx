// Jump-to-address box: press Enter or / (or the search button in the toolbar, hud/Dock.tsx) to
// open, type, arrows + Enter to go.
import { component } from 'sigx';
import { linkAfter, loadIndex, search, townAt, type Hit } from './index.ts';
import { hoursText } from '@elmhood/protocol';
import { golfRoundActive } from '../discgolf/store.ts';
import { gameKey } from '../hud/panels.ts';
import { placeTime } from '../places/store.ts';
import { me, teleport } from '../state.ts';
import { chat, openChat } from '../chat/store.ts';
import { typingIn } from '../hud/typing.ts';

/** For the toolbar: open the box, and whether it is open. */
export const searchUi = { open: () => {}, isOpen: () => false };

export const Search = component((ctx) => {
    const st = ctx.signal({ open: false, q: '', sel: 0, results: [] as Hit[] });
    let all: Hit[] = [], here = '';
    // what was typed, found again among everything that has come (typing never waits for a list)
    const find = () => { st.results = search(all, st.q, 8, here); st.sel = Math.min(st.sel, Math.max(st.results.length - 1, 0)); };
    let input: HTMLInputElement | null = null;

    const open = () => {
        st.open = true; st.q = ''; st.results = []; st.sel = 0;
        document.exitPointerLock?.();
        here = townAt(me.position.x, me.position.z);
        loadIndex((h) => { all = h; if (st.open && st.q) find(); });
        setTimeout(() => input?.focus(), 0);
    };
    const close = () => { st.open = false; };
    searchUi.open = open;
    searchUi.isOpen = () => st.open;
    const go = (h: Hit | undefined) => {
        if (!h) return;
        teleport(h.x, h.z, h.yaw, h.beside ? 'beside' : undefined);
        history.replaceState(null, '', linkAfter(location.href, h));
        close();
    };

    const onKey = (e: KeyboardEvent) => {
        // (a key held down doesn't count: the Enter that put a note down on a board, hall/HallHud.tsx)
        if (st.open || e.repeat || golfRoundActive()) return;
        // in a chat Enter writes a line
        if (e.key === 'Enter' && chat.mine && gameKey(e)) { e.preventDefault(); openChat(); return; }
        if ((e.key === 'Enter' || e.key === '/') && !typingIn(e.target)) { e.preventDefault(); open(); }
    };
    window.addEventListener('keydown', onKey);
    ctx.onUnmounted(() => window.removeEventListener('keydown', onKey));

    const onInput = (e: Event) => {
        st.q = (e.target as HTMLInputElement).value;
        st.sel = 0;
        find();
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
            {st.open && (
                <div class="search">
                    <input
                        ref={(el: HTMLInputElement) => { input = el; }}
                        placeholder="Adress, gata eller plats…"
                        value={st.q}
                        onInput={onInput}
                        onKeydown={onInputKey}
                        onKeyup={(e: KeyboardEvent) => e.stopPropagation()}
                        onBlur={() => setTimeout(close, 150)}
                    />
                    <ul>
                        {st.results.map((h, i) => (
                            <li class={i === st.sel ? 'sel' : ''} onMousedown={() => go(h)}>
                                <span>{h.label}</span><small>{h.place ? `${h.detail} · ${hoursText(h.place, placeTime())}` : h.detail}</small>
                            </li>
                        ))}
                        {st.q && !st.results.length && <li class="none">Inga träffar</li>}
                    </ul>
                </div>
            )}
        </>
    );
});

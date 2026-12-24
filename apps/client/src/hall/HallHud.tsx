// The hall's DOM half: N (or the button) to write a note on the board you stand by, the card for
// the note you look at, @name suggestions while writing, and a heads-up when someone mentions you.
import { hands, fingers } from '../input/playing.ts';
import { Key } from '../hud/Key.tsx';
import { component } from 'sigx';
import { mentionKey, mentionRuns, NOTE, NOTE_COLOURS, type Note } from '@elmhood/protocol';
import { hud, teleport } from '../state.ts';
import { remotes } from '../net/net.ts';
import { TOUCH } from '../device.ts';
import { loadTile, tileData } from '../world/tileIndex.ts';
import type { GenTile } from '@elmhood/town-kit';
import { freeSpot, outsideDoor, spotNear } from './geom.ts';
import { aim } from './Halls.tsx';
import { drag, hallUi, isMine, markSeen, mentioned, moveNote, notes, putUp, redraw, takeDown } from './notes.ts';
import { hallsByTile, hallsOf } from './found.ts';
import { screenUi, wishes } from './wishes.ts';
import { mapState } from '../map/store.ts';
import { hub } from '../games/hub.ts';
import { STAGES, ticketOf } from './boards.ts';
import { serverNow } from '../net/clock.ts';
import { typingIn } from '../hud/typing.ts';
import { stopGuest } from '../account/members.ts';

const when = (t: number) => new Date(t).toLocaleString('sv-SE', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });

/** Note text as DOM, @mentions marked (no innerHTML: notes are written by anyone). */
const NoteText = (text: string) => mentionRuns(text).map((r) => r.mention ? <b class="mention">{r.text}</b> : <span>{r.text}</span>);

/** The note's number and how far its wish has come (boards.ts); nothing until we know of any. */
const TicketOf = (id: string) => {
    if (!wishes.board.at) return null;
    const t = ticketOf(id, wishes.board, wishes.all, serverNow());
    if (!t) return <small class="ticket">Lappen får ett nummer om några minuter</small>;
    return (
        <div class="ticket">
            <b>{t.n}</b>
            <ol>{STAGES.map((s, i) => <li class={i === t.stage ? 'on' : i < t.stage ? 'past' : ''}>{i === t.stage && t.what ? `${s}: ${t.what}` : s}</li>)}</ol>
        </div>
    );
};

/** People to suggest after "@": who is here now, and who has written or been mentioned on notes. */
function people(): string[] {
    const names = new Map<string, string>();
    const add = (n: string) => { const k = mentionKey(n); if (k && !names.has(k)) names.set(k, n.trim().replace(/\s+/g, '_')); };
    for (const r of remotes.values()) if (!r.test) add(r.name);
    for (const n of notes.list) { add(n.author); for (const m of n.mentions) add(m); }
    names.delete(mentionKey(hud.name));
    return [...names.values()];
}

/** Finds a board by id, loading its tile's data if it hasn't been visited yet, and the spot outside its hall's door. */
async function spotByBoard(board: string): Promise<{ x: number; z: number; yaw: number } | null> {
    for (const id of hallsByTile.keys()) {
        const t = tileData.get(id) ?? (await loadTile(id));
        if (!t) continue;
        const h = hallsOf(t as GenTile).find((x) => x.boards.some((b) => b.id === board));
        if (h?.doors[0]) return outsideDoor(h, h.doors[0]);
    }
    return null;
}

const keysOnly = () => hands() === 'keys';

export const HallHud = component((ctx) => {
    const st = ctx.signal({ text: '', colour: NOTE_COLOURS[0] as string, error: '', busy: false, sugg: [] as string[], sel: 0, cardErr: '' });
    let area: HTMLTextAreaElement | null = null;
    /** where the new note goes, fixed when the panel opens */
    let place = { board: '', u: 0.5, v: 0.5 };

    const open = () => {
        const b = aim.board;
        if (!b || hallUi.writing) return;
        // where accounts can be made a note is a member's (notes.ts): the panel says so instead
        if (stopGuest('notes')) return;
        const onBoard = notes.list.filter((n) => n.board === b.id);
        place = { board: b.id, ...(aim.u >= 0 ? spotNear(b, onBoard, aim.u, aim.v) : freeSpot(b, onBoard)) };
        hallUi.writing = true; st.error = ''; st.sugg = [];
        document.exitPointerLock?.();
        setTimeout(() => area?.focus(), 0);
    };
    const close = () => { hallUi.writing = false; };
    const submit = async () => {
        if (st.busy || !st.text.trim()) return;
        st.busy = true;
        st.error = await putUp({ board: place.board, text: st.text, author: hud.name, colour: st.colour, u: place.u, v: place.v });
        st.busy = false;
        if (!st.error) { st.text = ''; close(); }
    };

    /** picks up one of your notes: it follows your aim until you put it down (click, R) or Esc */
    const startMove = (n: Note) => {
        if (!isMine(n.id) || hallUi.writing) return;
        drag.id = n.id; drag.u = n.u; drag.v = n.v;
        hallUi.moving = n.id; hallUi.reading = ''; st.cardErr = '';
        redraw();
    };
    const endMove = async (keep: boolean) => {
        const id = hallUi.moving;
        if (!id) return;
        hallUi.moving = '';
        const u = drag.u, v = drag.v;
        drag.id = '';
        redraw();
        if (keep) st.cardErr = await moveNote(id, u, v);
    };

    /** The keys the board has a use for just now are its alone: it hears them first (the capture phase)
     *  and lets nobody else have them. R lifts a note and puts it down, as it does a ball (physics/props/);
     *  M is the map's here too. Enter is the search's, Esc every panel's, and once a note is down nothing
     *  tells them the press was the board's. */
    const onKey = (e: KeyboardEvent) => {
        if (typingIn(e.target)) return;
        if (hallUi.writing || mapState.open || hub.open) return;
        const mine = () => { e.preventDefault(); e.stopPropagation(); return !e.repeat; };
        if (hallUi.moving) {
            if (e.code === 'Escape') { if (mine()) void endMove(false); }
            else if (e.code === 'KeyR' || e.code === 'Enter') { if (mine()) void endMove(true); }
            return;
        }
        if (e.code === 'KeyN' && hallUi.board && !screenUi.wish) { if (mine()) open(); }
        else if (e.code === 'KeyR' && hallUi.reading) {
            const n = notes.list.find((x) => x.id === hallUi.reading);
            if (n && isMine(n.id) && mine()) startMove(n);
        }
    };
    /** a click puts the note you are moving down (not a click on the HUD's own buttons) */
    const onDown = (e: MouseEvent) => {
        if (!hallUi.moving || e.button !== 0 || TOUCH) return;
        if (e.target instanceof Element && e.target.closest('button')) return;
        void endMove(true);
    };
    window.addEventListener('keydown', onKey, true);
    window.addEventListener('mousedown', onDown);
    ctx.onUnmounted(() => {
        window.removeEventListener('keydown', onKey, true);
        window.removeEventListener('mousedown', onDown);
        if (hallUi.moving) { hallUi.moving = ''; drag.id = ''; redraw(); }
    });

    /** the @word the caret is in, if any */
    const mentionAtCaret = () => {
        if (!area) return null;
        const before = area.value.slice(0, area.selectionStart);
        const m = /(^|[^\p{L}\p{N}_])@([\p{L}\p{N}_.-]{0,20})$/u.exec(before);
        return m ? { start: before.length - m[2]!.length, word: m[2]! } : null;
    };
    const suggest = () => {
        const m = mentionAtCaret();
        const k = m ? mentionKey(m.word) : '';
        st.sugg = m ? people().filter((n) => mentionKey(n).startsWith(k)).slice(0, 6) : [];
        st.sel = 0;
    };
    const pick = (name: string) => {
        const m = mentionAtCaret();
        if (!m || !area) return;
        const rest = area.value.slice(area.selectionStart);
        st.text = area.value.slice(0, m.start) + name + ' ' + rest;
        st.sugg = [];
        const caret = m.start + name.length + 1;
        setTimeout(() => { area!.value = st.text; area!.setSelectionRange(caret, caret); area!.focus(); }, 0);
    };
    const onAreaKey = (e: KeyboardEvent) => {
        e.stopPropagation(); // don't walk while typing
        if (st.sugg.length && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) {
            e.preventDefault();
            st.sel = (st.sel + (e.key === 'ArrowDown' ? 1 : st.sugg.length - 1)) % st.sugg.length;
        } else if (st.sugg.length && (e.key === 'Enter' || e.key === 'Tab')) { e.preventDefault(); pick(st.sugg[st.sel]!); }
        else if (e.key === 'Escape') close();
        else if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) { e.preventDefault(); void submit(); }
    };

    const goTo = async (n: Note) => {
        markSeen([n.id]);
        const s = await spotByBoard(n.board);
        if (s) teleport(s.x, s.z, s.yaw);
    };

    return () => {
        const reading = hallUi.reading ? notes.list.find((n) => n.id === hallUi.reading) : undefined;
        const ping = mentioned.list[0];
        const left = NOTE.maxText - [...st.text].length;
        return (
            <>
                {hallUi.hall && <div class="hall-name">{hallUi.hall}</div>}
                {hallUi.moving && (
                    <div class="hall-hint note-move">
                        {fingers() ? <span>Sikta dit lappen ska sitta</span>
                            : hands() === 'pad' ? <span>Sikta dit lappen ska sitta</span>
                            : <span>Sikta dit lappen ska sitta · <kbd>klick</kbd> eller <kbd>R</kbd> sätter den där · <kbd>Esc</kbd> ångrar</span>}
                        {!keysOnly() && <button onClick={() => void endMove(false)}>Avbryt</button>}
                        {!keysOnly() && <button class="primary" onClick={() => void endMove(true)}>Sätt här</button>}
                    </div>
                )}
                {hallUi.board && !hallUi.writing && !hallUi.moving && !reading && !screenUi.looking && (
                    fingers() ? <button class="hall-write-btn" onClick={open}>📝 Ny lapp</button>
                        : <div class="hall-hint"><Key k="N" /> sätt upp en lapp · titta på en lapp för att läsa den</div>
                )}
                {st.cardErr && !reading && !hallUi.writing && <div class="hall-hint note-err">{st.cardErr}</div>}
                {reading && !hallUi.writing && !hallUi.moving && (
                    <div class="note-card" style={{ background: reading.colour }}>
                        <p>{NoteText(reading.text)}</p>
                        <small>{reading.author} · {when(reading.at)}</small>
                        {TicketOf(reading.id)}
                        {isMine(reading.id) && (
                            <div class="note-row">
                                <button onClick={() => startMove(reading)}>{keysOnly() ? <span><kbd>R</kbd> Flytta</span> : 'Flytta'}</button>
                                <button class="note-down" onClick={async () => { st.cardErr = await takeDown(reading.id); }}>Ta ner</button>
                            </div>
                        )}
                        {st.cardErr && <em>{st.cardErr}</em>}
                    </div>
                )}
                {hallUi.writing && (
                    <div class="note-writer" style={{ background: st.colour }}>
                        <textarea
                            ref={(el: HTMLTextAreaElement) => { area = el; }}
                            placeholder="Idé eller önskan… skriv @namn för att nämna någon"
                            maxLength={NOTE.maxText}
                            value={st.text}
                            onInput={(e: Event) => { st.text = (e.target as HTMLTextAreaElement).value; suggest(); }}
                            onKeydown={onAreaKey}
                            onKeyup={(e: KeyboardEvent) => { e.stopPropagation(); if (e.key.startsWith('Arrow') && !st.sugg.length) suggest(); }}
                            onClick={suggest}
                        />
                        {st.sugg.length > 0 && (
                            <ul class="note-sugg">
                                {st.sugg.map((n, i) => <li class={i === st.sel ? 'sel' : ''} onMousedown={(e: MouseEvent) => { e.preventDefault(); pick(n); }}>@{n}</li>)}
                            </ul>
                        )}
                        <div class="note-row">
                            {NOTE_COLOURS.map((c) => (
                                <button class={c === st.colour ? 'swatch on' : 'swatch'} style={{ background: c }} title="Färg" onClick={() => { st.colour = c; }} />
                            ))}
                            <span class="note-left">{left}</span>
                        </div>
                        {st.error && <em class="note-err">{st.error}</em>}
                        <div class="note-row">
                            <button class="note-cancel" onClick={close}>Avbryt</button>
                            <button class="primary" disabled={st.busy || !st.text.trim()} onClick={() => void submit()}>Sätt upp</button>
                        </div>
                        <small class="muted">Alla som spelar kan läsa lappen. Du kan flytta och ta ner dina egna lappar.</small>
                    </div>
                )}
                {ping && !hallUi.writing && (
                    <div class="note-ping">
                        <b>📌 {ping.author} nämnde dig på en lapp</b>
                        <p>{NoteText([...ping.text].slice(0, 120).join(''))}</p>
                        <div class="note-row">
                            <button onClick={() => markSeen([ping.id])}>OK</button>
                            <button class="primary" onClick={() => void goTo(ping)}>Gå dit</button>
                        </div>
                    </div>
                )}
            </>
        );
    };
});

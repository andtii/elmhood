// The graffiti wall on the HUD: the prompt before it (zone E), and the panel (zone D) with the tags one
// stands before (whose, and what one can do about each) and the making of one's own from stencils.
import { component } from 'sigx';
import { COLOUR_NAMES, PARTS_MOST, STENCILS, TAG_COLOURS, TAG_GRID, TAG_KEEP_S, TAG_SIZES, TAG_TURNS, tagWords, type Tag, type TagPart } from '@elmhood/protocol';
import { account, isAccount } from '../account/store.ts';
import { isHeldBack, stopGuest } from '../account/members.ts';
import { dayLabel } from '../events/format.ts';
import { padNav } from '../games/pad.ts';
import { Icon } from '../hud/icons.tsx';
import { closePanel, isOpen } from '../hud/panels.ts';
import { PromptButton } from '../hud/PromptButton.tsx';
import { promptFree } from '../hud/promptFree.ts';
import { myTurn } from '../hud/xTurn.ts';
import { serverNow } from '../net/clock.ts';
import { blockedKey, mayReport, openReport } from '../safety/store.ts';
import { hud, me } from '../state.ts';
import { graffiti, openWall, spray, takeAway, wipe } from './state.ts';
import { BLOCKED_PAINT, gridAt, OUTLINES, paintTag, placed } from './stencils.ts';
import { TagPicture } from './TagPicture.tsx';
import { atWall, slotFor, tagsAt } from './wall.ts';
import './graffiti.css';
import { gamepad } from '../input/pad.ts';

const stop = (e: Event) => e.stopPropagation();

export const GraffitiPrompt = component((ctx) => {
    const ui = promptFree(ctx);
    return () => graffiti.prompt && myTurn('graffiti') && !isOpen('graffiti') && ui.free
        ? <PromptButton cls="glide-prompt" icon="spray" text={graffiti.done || !graffiti.known ? 'Titta på taggarna' : 'Spraya en tagg'} k="X" press={openWall} data={{ 'data-graffiti': 'wall' }} />
        : null;
});

/** The colour each stencil comes in, and where the first, the second … is put: apart, so none hides another. */
const FIRST = [2, 0, 7, 8, 6, 1, 2, 4, 5, 9, 4, 3], SPOTS = [[3, 3], [0, 0], [6, 0], [0, 6], [6, 6]] as const;
/** Stencil `n`, on the first of those spots that is empty. */
function fresh(n: number, parts: readonly TagPart[]): TagPart {
    const [x, y] = SPOTS.find(([a, b]) => !parts.some((p) => p.x === a && p.y === b)) ?? SPOTS[0];
    return { s: n, c: FIRST[n] ?? 0, z: 1, t: 1, x, y };
}

export const GraffitiPanel = component((ctx) => {
    const ui = ctx.signal({ parts: [] as TagPart[], on: -1, before: [] as Tag[], sure: 0 });
    const nav = padNav('.gr-panel', '.gr-stencil');
    let big: HTMLCanvasElement | null = null, dragging = false, was = false;
    const draw = () => {
        const g = big?.getContext('2d');
        if (!g || !big) return;
        const n = big.width, part = ui.parts[ui.on];
        g.clearRect(0, 0, n, n);
        paintTag(g, ui.parts, n);
        if (part) {
            const at = placed(part);
            g.save();
            g.translate(at.x * n, at.y * n); g.rotate(at.turn);
            g.strokeStyle = '#2E3A5C'; g.lineWidth = 3; g.setLineDash([9, 7]);
            const h = (at.size * n) / 2 + 3;
            g.strokeRect(-h, -h, h * 2, h * 2);
            g.restore();
        }
    };
    const set = (parts: TagPart[], on = ui.on) => { ui.parts = parts; ui.on = on; draw(); };
    const change = (d: Partial<TagPart>) => { if (ui.parts[ui.on]) set(ui.parts.map((p, i) => (i === ui.on ? { ...p, ...d } : p))); };
    const add = (n: number) => { if (ui.parts.length < PARTS_MOST) set([...ui.parts, fresh(n, ui.parts)], ui.parts.length); };
    /** where on the picture a finger is (0..1) */
    const at = (e: PointerEvent) => { const r = big!.getBoundingClientRect(); return { x: (e.clientX - r.left) / r.width, y: (e.clientY - r.top) / r.height }; };
    const down = (e: PointerEvent) => {
        e.stopPropagation();
        const f = at(e);
        // the uppermost there, else the one chosen stays so
        const hit = ui.parts.map((p, i) => ({ i, q: placed(p) })).filter(({ q }) => Math.hypot(f.x - q.x, f.y - q.y) < q.size * 0.55).at(-1);
        if (!hit) return;
        big!.setPointerCapture(e.pointerId);
        dragging = true;
        set(ui.parts, hit.i);
    };
    const move = (e: PointerEvent) => { const p = ui.parts[ui.on]; if (dragging && p) { const f = at(e), to = gridAt(f.x, f.y, p.z); if (to.x !== p.x || to.y !== p.y) change(to); } };
    const up = () => { dragging = false; };
    const key = (e: KeyboardEvent) => {
        if (!isOpen('graffiti')) return;
        if (e.code === 'Escape') { closePanel('graffiti'); return; }
        const p = ui.parts[ui.on], by = ({ ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] } as Record<string, [number, number]>)[e.code];
        if (!p || !by || document.activeElement !== big) return;
        e.preventDefault(); e.stopPropagation();
        change({ x: Math.max(0, Math.min(TAG_GRID - 1, p.x + by[0])), y: Math.max(0, Math.min(TAG_GRID - 1, p.y + by[1])) });
    };
    addEventListener('keydown', key, true);
    // what one stands before, and the panel shut once one has walked off
    const look = setInterval(() => {
        const open = isOpen('graffiti');
        if (open !== was) { was = open; ui.sure = 0; nav.reset(); }
        if (!open) return;
        const { x, z } = me.position;
        if (!atWall(x, z)) { closePanel('graffiti'); return; }
        const now = tagsAt(graffiti.tags, x, z);
        if (now.map((t) => t.id).join() !== ui.before.map((t) => t.id).join()) { ui.before = now; ui.sure = 0; }
    }, 200);
    let frame = 0;
    const pads = () => {
        frame = requestAnimationFrame(pads);
        if (!isOpen('graffiti')) return;
        const pad = gamepad();
        if (pad) nav.step(pad, () => closePanel('graffiti'));
    };
    pads();
    ctx.onUnmounted(() => { removeEventListener('keydown', key, true); clearInterval(look); cancelAnimationFrame(frame); });

    const go = async () => { if (ui.parts.length && await spray(slotFor(graffiti.tags, me.position.x, me.position.z), ui.parts.map((p) => ({ ...p })))) { set([], -1); } };
    const row = (t: Tag) => {
        const mine = t.pid === hud.pid, now = serverNow(), left = Math.max(1, Math.min(7, Math.ceil((t.at + TAG_KEEP_S - now / 1000) / 86400))), staff = !!account.info?.role;
        const act = () => {
            if (ui.sure !== t.id) { ui.sure = t.id; return; }
            ui.sure = 0; void (mine ? takeAway(t.id) : wipe(t.id));
        };
        return (
            <li key={t.id} class="gr-tag">
                <TagPicture cls="gr-small" parts={t.parts} colour={blockedKey(t.pid) ? BLOCKED_PAINT : undefined} />
                <div><b>{mine ? 'Din tagg' : blockedKey(t.pid) ? 'Någon du blockerat' : t.name}</b><small>{dayLabel(t.at * 1000, now)} · borta om {left} {left === 1 ? 'dag' : 'dagar'}</small></div>
                {(mine || staff) && <button class="gr-act" disabled={graffiti.busy} onClick={act}>{ui.sure === t.id ? 'Säkert?' : mine ? 'Ta bort' : 'Sudda'}</button>}
                {!mine && mayReport() && <button class="gr-act" onClick={() => openReport(t.pid, t.name, { reason: 'tag', text: `Taggen på graffitiväggen: ${tagWords(t.parts)}.` })}>Anmäl</button>}
            </li>
        );
    };
    const maker = () => {
        const p = ui.parts[ui.on];
        return (
            <div class="gr-make">
                <div class="gr-board">
                    <canvas class="gr-big" width={400} height={400} tabIndex={0} aria-label="Din tagg. Dra figurerna dit du vill ha dem." ref={(c: HTMLCanvasElement | null) => { big = c; draw(); }}
                        onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} />
                    {!ui.parts.length && <span class="gr-hint">Välj en figur</span>}
                </div>
                <div class="gr-tools">
                    <div class="gr-stencils">{STENCILS.map((n, i) => (
                        <button class="gr-stencil" aria-label={`Lägg till ${n}`} title={n} disabled={ui.parts.length >= PARTS_MOST} onClick={() => add(i)}><svg viewBox="-54 -54 108 108"><path fill-rule="evenodd" d={OUTLINES[i]} /></svg></button>
                    ))}</div>
                    <div class="gr-colours">{TAG_COLOURS.map((c, i) => <button aria-label={COLOUR_NAMES[i]} title={COLOUR_NAMES[i]} aria-pressed={p?.c === i} disabled={!p} style={{ background: c }} onClick={() => change({ c: i })} />)}</div>
                    <div class="gr-change">
                        <button disabled={!p} onClick={() => change({ z: (p!.z + 1) % TAG_SIZES.length })}>Storlek</button>
                        <button disabled={!p} onClick={() => change({ t: (p!.t + 1) % TAG_TURNS.length })}>Luta</button>
                        <button disabled={!p} onClick={() => set(ui.parts.filter((_, i) => i !== ui.on), ui.parts.length - 2)}>Ta bort</button>
                    </div>
                </div>
                <button class="gr-go" disabled={!ui.parts.length || graffiti.busy} onClick={go}>Spraya</button>
                <p class="gr-small-text">{ui.parts.length} av {PARTS_MOST} figurer. En tagg om dagen. Den bleknar och är borta om en vecka.</p>
            </div>
        );
    };
    return () => {
        if (!isOpen('graffiti')) return null;
        return (
            <section class="panel hud-menu gr-panel" aria-label="Graffitiväggen" onPointerDown={stop}>
                <header class="menu-head"><b>Graffitiväggen</b><button class="x" aria-label="Stäng" onClick={() => closePanel('graffiti')}><Icon name="close" size={18} /></button></header>
                {ui.before.length > 0 && <ul class="gr-tags">{ui.before.map(row)}</ul>}
                {graffiti.note && <p class="gr-note" role="status">{graffiti.note}</p>}
                {isHeldBack() ? <><p>Att göra en tagg är för medlemmar.</p><button class="gr-go" onClick={() => stopGuest('tag')}>Bli medlem</button></>
                    : !graffiti.known ? <p>Väggen svarar inte just nu.</p>
                    : graffiti.done ? <p>Dagens tagg är gjord. Kom tillbaka i morgon!</p>
                    : graffiti.can ? maker()
                    : <p>{isAccount() ? 'Du kan inte göra en tagg just nu.' : 'Skapa ett konto i menyn så kan du göra en tagg.'}</p>}
            </section>
        );
    };
});

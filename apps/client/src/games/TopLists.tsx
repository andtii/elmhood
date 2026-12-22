// "Topplistor", a page of Alla spel (Hub.tsx, which has its keys and its gamepad): every game with a
// shared list, this week's or the last 90 days', me and my friends marked. Mounted only while open.
import { component } from 'sigx';
import { friends } from '../friends/store.ts';
import { blockedKey } from '../safety/store.ts';
import { askToJoin, isHeldBack } from '../account/members.ts';
import { hud } from '../state.ts';
import { hub } from './hub.ts';
import { followLists, LISTS, rowsOf, topLists, type ListDef } from './topLists.ts';
import './topLists.css';

const TAG = { me: 'du', friend: 'vän', blocked: '', '': '' } as const;

/** `play`: to where this list's game is played. */
export const TopLists = component<{ play: (d: ListDef) => void }>((ctx) => {
    followLists(true);
    ctx.onUnmounted(() => followLists(false));
    return () => {
        const { lists, why, week } = topLists;
        const mates = new Set((friends.list?.friends ?? []).map((f) => f.pid));
        const tab = (on: boolean, text: string) => (
            <button class={`hub-btn hub-small tl-tab${week === on ? ' tl-on' : ' hub-ghost'}`} aria-pressed={week === on} onClick={() => { topLists.week = on; }}>{text}</button>
        );
        return (
            <div class="hub-body">
                <h1 class="hub-h1">Topplistor</h1>
                <div class="tl-bar">
                    {tab(true, 'Den här veckan')}
                    {tab(false, '90 dagar')}
                    <button class="hub-btn hub-small hub-ghost" onClick={() => { hub.lists = false; }}>‹ Alla spel</button>
                </div>
                {isHeldBack() && (
                    <div class="hub-mine-bar">
                        <span>Topplistorna är för medlemmar. Som gäst kan du titta, och med ett konto kommer du med.</span>
                        <button class="hub-btn hub-small" onClick={() => { hub.open = false; askToJoin('top'); }}>Bli medlem</button>
                    </div>
                )}
                {why && <p class="hub-note">{why}</p>}
                {!lists && !why && <p class="hub-sub">Hämtar listorna…</p>}
                {lists && (
                    <div class="tl-lists">
                        {LISTS.map((d) => {
                            const rows = rowsOf((week ? lists.week : lists.top)[d.id], hud.pid, mates, blockedKey);
                            return (
                                <section class="tl-list" data-list={d.id}>
                                    <header>
                                        <span class="tl-icon" aria-hidden="true">{d.icon}</span>
                                        <span class="tl-name"><b>{d.title}</b><small>{d.note}</small></span>
                                        <button class="hub-btn hub-small hub-ghost" aria-label={`Spela ${d.title}`} onClick={() => ctx.props.play(d)}>Spela ›</button>
                                    </header>
                                    {rows.length ? (
                                        <ol>{rows.map((r) => (
                                            <li class={r.who ? `tl-${r.who}` : ''}>
                                                <span class="tl-place">{r.place}</span>
                                                <span class="tl-who">{r.name}{TAG[r.who] && <small>{TAG[r.who]}</small>}</span>
                                                <span class="tl-score">{r.score}</span>
                                            </li>
                                        ))}</ol>
                                    ) : <p class="tl-none">{week ? 'Ingen har spelat än i veckan. Bli först!' : 'Ingen är med än. Bli först!'}</p>}
                                </section>
                            );
                        })}
                    </div>
                )}
                <p class="hub-foot">De tio bästa i varje spel, med varje spelares bästa resultat. Veckan börjar på måndag.</p>
            </div>
        );
    };
});

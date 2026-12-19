// Liatorp Adventures on screen. In Liatorp the prompt asks whether to go in (J); in it: your level,
// XP and coins under your name (zone A, AdvCorner) with the quests under way, a prompt to talk to
// the person you stand by (J), the panel (zone D) for what they say, the quest log, the armours
// and ICA's shelf, and a note at the top for what just happened.
import { component } from 'sigx';
import { me } from '../state.ts';
import { serverNow } from '../net/clock.ts';
import { TOUCH } from '../device.ts';
import { PromptButton } from '../hud/PromptButton.tsx';
import { promptFree, promptTakenByOthers } from '../hud/promptFree.ts';
import { closePanel, gameKey, isOpen, openPanel, panels } from '../hud/panels.ts';
import { Icon } from '../hud/icons.tsx';
import { adv, commit, leave, line, note, offerUp } from './store.ts';
import { goIn, hopOut } from './travel.ts';
import { Timing } from './Timing.tsx';
import { NPCS, npcById, type NpcId } from './places.ts';
import { QUESTS, activeQuests, advance, drop, handIn, mark, questsAt, stepOf, tally, take, taskLine, type Quest } from './quests.ts';
import { twistOf } from './twists.ts';
import { levelOf } from './progress.ts';
import { ARMOURS, SNACK, buy, ownedArmours, worn } from './shop.ts';
import { CELLS } from './mow.ts';
import { coinSound, doneSound } from './sound.ts';
import { getPaid, kronor, spend } from '../wallet/store.ts';
import { inLiatorp } from './zone.ts';
import './adventure.css';

/** Out past Liatorp's edge by this much, the adventure ends by itself (m). */
const OUT = 60;


const MAIN_IDS = QUESTS.filter((q) => !q.again).map((q) => q.id);

function talkTo(id: NpcId) {
    adv.talk = id;
    adv.said = { npc: '', text: '' };
    // greeting someone a quest asks to be greeted
    let s = adv.save;
    for (const q of activeQuests(s)) if (q.goal.kind === 'talk') { const i = q.goal.to.indexOf(id); if (i >= 0) s = mark(s, q, i); }
    if (s !== adv.save) { commit(s); line(`Du hälsade på ${npcById(id).name}`); }
    // asking for help with a snag
    for (const q of activeQuests(adv.save)) {
        const st = stepOf(q, adv.save.quests[q.id]);
        if (st?.k !== 'talk' || st.npc !== id) continue;
        const next = advance(adv.save, q);
        commit(next);
        adv.said = { npc: id, text: st.say };
        const now = stepOf(q, next.quests[q.id]);
        line(now ? `Nu: ${now.task}` : `Nu kan du fortsätta: ${q.task.toLowerCase()}`, 4000);
    }
    openPanel('aventyr');
}

function accept(q: Quest) {
    commit(take(adv.save, q, serverNow()));
    line(`Nytt uppdrag: ${q.title}`);
}

function hand(q: Quest) {
    const h = handIn(adv.save, q, serverNow());
    commit(h.save);
    getPaid(h.coins);
    doneSound();
    if (!adv.note || performance.now() > adv.noteUntil) note(`${q.title}: klart! +${h.xp} XP, +${h.coins} kr`);
}

/** The prompts at the bottom, the note at the top, the J key, leaving at Liatorp's edge. */
export const AdventureHud = component((ctx) => {
    const ui = promptFree(ctx, true);
    const tick = ctx.signal({ n: 0 });
    const timer = window.setInterval(() => {
        const x = me.position.x, z = me.position.z, inside = inLiatorp(x, z);
        if (adv.inside !== inside) adv.inside = inside;
        document.body.classList.toggle('adv-world', adv.on);
        if (adv.on && !adv.fade && !inLiatorp(x, z, -OUT)) leave('Du lämnade Liatorp. Allt du gjort i Liatorp Adventures är sparat.');
        if (!adv.on && adv.declined && !inLiatorp(x, z, -OUT)) adv.declined = false;
        // walked away from the one talked to
        if (adv.talk) { const n = npcById(adv.talk); if (Math.hypot(x - n.x, z - n.z) > 7 || !isOpen('aventyr')) adv.talk = ''; }
        tick.n++;
    }, 250);
    const onKey = (e: KeyboardEvent) => {
        if (e.code !== 'KeyJ' || !gameKey(e) || promptTakenByOthers()) return;
        if (adv.fade || adv.timing) return;
        if (offerUp()) { e.preventDefault(); goIn(); }
        else if (adv.on && adv.near && !adv.talk) { e.preventDefault(); talkTo(adv.near); }
    };
    window.addEventListener('keydown', onKey);
    ctx.onUnmounted(() => { clearInterval(timer); window.removeEventListener('keydown', onKey); document.body.classList.remove('adv-world'); });

    return () => {
        void tick.n;
        const now = performance.now();
        const top = now < adv.noteUntil ? adv.note : now < adv.lineUntil ? adv.line : '';
        return (
            <>
                {adv.on && <div class="adv-vignette" aria-hidden="true" />}
                {adv.fade && (
                    <div class={`adv-fade ${adv.fade}`} aria-live="polite">
                        <b>{adv.fadeText}</b>
                        <span>{adv.fadeText === 'Liatorp Adventures' ? 'Bara ni som är med i äventyret ser varandra här.' : 'Tillbaka bland alla andra.'}</span>
                    </div>
                )}
                {top && <div class={now < adv.noteUntil ? 'adv-note big' : 'adv-note'} aria-live="polite">{top}</div>}
                {ui.free && offerUp() && (
                    <div class="adv-offer" onPointerDown={(e: Event) => e.stopPropagation()}>
                        <b>🌾 Liatorp Adventures</b>
                        <span>Hjälp byborna med uppdrag, gå upp i nivå, få rustningar och handla på ICA.</span>
                        <div class="adv-row">
                            <button class="adv-btn go" onClick={() => goIn()}>Gå in{!TOUCH && <kbd>J</kbd>}</button>
                            <button class="adv-btn" onClick={() => { adv.declined = true; }}>Inte nu</button>
                        </div>
                    </div>
                )}
                {ui.free && adv.on && adv.timing && <Timing />}
                {ui.free && adv.on && adv.near && !adv.talk && !adv.timing && (
                    <PromptButton data={{ 'data-adv': adv.near }} text={`Prata med ${npcById(adv.near).name}`} k="J" press={() => talkTo(adv.near as NpcId)} />
                )}
            </>
        );
    };
});

/** Zone A, under your name while in the adventure: level, XP, coins; the quests under way. */
export const AdvCorner = component(() => () => {
    if (!adv.on) {
        // said "Inte nu" or hopped out: the way back in, while in Liatorp
        if (!adv.declined || !adv.inside || adv.fade) return null;
        return <div class="adv-corner"><button class="chip adv-chip" onClick={() => goIn()}>🌾 Liatorp Adventures</button></div>;
    }
    const s = adv.save, l = levelOf(s.xp), act = activeQuests(s);
    return (
        <div class="adv-corner">
            <button class="chip adv-chip" title="Liatorp Adventures" aria-label={`Liatorp Adventures, nivå ${l.level}: öppna uppdragen`} onClick={() => { adv.talk = ''; openPanel(isOpen('aventyr') ? '' : 'aventyr'); }}>
                <span class="adv-lvl">Nv {l.level}</span>
                <span class="adv-xp" title={l.need ? `${l.into} av ${l.need} XP` : 'Högsta nivån'}><i style={{ width: `${l.need ? Math.round((100 * l.into) / l.need) : 100}%` }} /></span>
                <span class="adv-coins">🪙 {kronor()}</span>
            </button>
            <button class="chip adv-out" onClick={() => hopOut()} title="Tillbaka till vanliga Liatorp">Hoppa ur</button>
            {!panels.open && act.length > 0 && (
                <ul class="adv-track">
                    {act.slice(0, 3).map((q) => {
                        const rec = s.quests[q.id], t = tally(q, rec, CELLS), snag = stepOf(q, rec);
                        return <li class={snag ? 'snag' : t.got >= t.need ? 'ready' : ''}><b>{snag ? `⚠ ${twistOf(q.id)!.title}` : q.title}</b> {taskLine(q, rec, CELLS, (id) => npcById(id).name)}</li>;
                    })}
                </ul>
            )}
        </div>
    );
});

const rewardText = (q: Quest) => `+${q.xp} XP · +${q.coins} kr${q.quick ? ` (+${q.quick.coins} kr om det går fort)` : ''}`;

/** Zone D: what a person says, or the quest log and the armours. */
export const AdventurePanel = component((ctx) => {
    const ui = ctx.signal({ tab: 'uppdrag' as 'uppdrag' | 'rustningar', why: '' });
    return () => {
        if (!adv.on || !isOpen('aventyr')) return null;
        void adv.version;
        const s = adv.save, now = serverNow(), l = levelOf(s.xp);
        const close = () => { adv.talk = ''; ui.why = ''; closePanel('aventyr'); };
        const head = (title: string, sub: string) => (
            <header class="menu-head">
                <b>{title}</b><span>{sub}</span>
                <button class="x" aria-label="Stäng" onClick={close}><Icon name="close" size={18} /></button>
            </header>
        );
        if (adv.talk) {
            const n = npcById(adv.talk), list = questsAt(n.id, s, now, CELLS);
            return (
                <section class="panel hud-menu adv-panel" aria-label={`${n.name}, ${n.role}`} onPointerDown={(e: Event) => e.stopPropagation()}>
                    {head(n.name, n.role)}
                    {adv.said.npc === n.id && <div class="adv-quest snag"><p class="adv-say">”{adv.said.text}”</p></div>}
                    {list.length === 0 && adv.said.npc !== n.id && <p class="adv-say">”{n.idle}”</p>}
                    {list.map(({ q, s: st }) => (
                        <div class={`adv-quest ${st}`}>
                            <h3>{st === 'ready' ? '✔ ' : st === 'available' ? '! ' : ''}{q.title}</h3>
                            {st === 'ready' && <p class="adv-say">”{q.thanks}”</p>}
                            {st === 'available' && <p class="adv-say">”{q.offer}”</p>}
                            {st === 'active' && <p>{stepOf(q, s.quests[q.id]) ? '⚠ ' : ''}{taskLine(q, s.quests[q.id], CELLS, (id) => npcById(id).name)}</p>}
                            {st !== 'active' && <p class="adv-reward">{rewardText(q)}{s.snack && ' · gurkmackan dubblar XP'}</p>}
                            <div class="adv-row">
                                {st === 'ready' && <button class="adv-btn go" onClick={() => hand(q)}>Lämna in</button>}
                                {st === 'available' && <button class="adv-btn go" onClick={() => accept(q)}>Ta uppdraget</button>}
                                {st === 'active' && <button class="adv-btn" onClick={() => commit(drop(adv.save, q))}>Ge upp</button>}
                            </div>
                        </div>
                    ))}
                    {n.id === 'hasse' && (
                        <div class="adv-shop">
                            <h3>ICA-hyllan <span>Du har {kronor()} kr</span></h3>
                            <div class="adv-item">
                                <span><b>{SNACK.name}</b> {SNACK.what}</span>
                                <button class="adv-btn" disabled={s.snack} onClick={() => { const b = buy(adv.save, 'macka', kronor()); if (b.ok && spend(b.price)) { commit(b.save); coinSound(); ui.why = ''; } else if (!b.ok) ui.why = b.why; }}>{s.snack ? 'Köpt' : `${SNACK.price} kr`}</button>
                            </div>
                            {ARMOURS.filter((a) => a.price).map((a) => {
                                const has = s.owned.includes(a.id);
                                return (
                                    <div class="adv-item">
                                        <span><b>{a.name}</b> från nivå {a.from}</span>
                                        <button class="adv-btn" disabled={has || l.level < (a.from ?? 1)} onClick={() => { const b = buy(adv.save, a.id, kronor()); if (b.ok && spend(b.price)) { commit(b.save); coinSound(); ui.why = ''; line(`Du köpte ${a.name} och tog på den`); } else if (!b.ok) ui.why = b.why; }}>
                                            {has ? 'Din' : l.level < (a.from ?? 1) ? `Nivå ${a.from}` : `${a.price} kr`}
                                        </button>
                                    </div>
                                );
                            })}
                            {ui.why && <p class="adv-why">{ui.why}</p>}
                        </div>
                    )}
                </section>
            );
        }
        const act = activeQuests(s), done = MAIN_IDS.filter((id) => s.quests[id]?.s === 'done').length, own = ownedArmours(s), wear = worn(s);
        return (
            <section class="panel hud-menu adv-panel" aria-label="Liatorp Adventures" onPointerDown={(e: Event) => e.stopPropagation()}>
                {head('Liatorp Adventures', `Nivå ${l.level} · ${kronor()} kr`)}
                <div class="adv-xpline"><i style={{ width: `${l.need ? Math.round((100 * l.into) / l.need) : 100}%` }} /><span>{l.need ? `${l.into} / ${l.need} XP till nivå ${l.level + 1}` : 'Högsta nivån!'}</span></div>
                <div class="adv-tabs" role="tablist">
                    <button role="tab" aria-selected={ui.tab === 'uppdrag'} class={ui.tab === 'uppdrag' ? 'on' : ''} onClick={() => { ui.tab = 'uppdrag'; }}>Uppdrag</button>
                    <button role="tab" aria-selected={ui.tab === 'rustningar'} class={ui.tab === 'rustningar' ? 'on' : ''} onClick={() => { ui.tab = 'rustningar'; }}>Rustningar</button>
                </div>
                {ui.tab === 'uppdrag' ? (
                    <div class="adv-log">
                        <p class="muted">Klara uppdrag: {done} av {MAIN_IDS.length}{s.snack ? ' · Gurkmacka: dubbel XP på nästa' : ''}</p>
                        {act.length === 0 && <p>Inga uppdrag just nu. Leta efter folk med ett gult <b class="adv-bang">!</b> över huvudet.</p>}
                        {act.map((q) => { const rec = s.quests[q.id], snag = stepOf(q, rec); return (
                            <div class={snag ? 'adv-quest active snag' : 'adv-quest active'}>
                                <h3>{q.title}</h3>
                                {snag && <p class="adv-snag">⚠ {twistOf(q.id)!.title} {twistOf(q.id)!.text}</p>}
                                <p>{taskLine(q, rec, CELLS, (id) => npcById(id).name)}</p>
                                <p class="adv-reward">{rewardText(q)}</p>
                            </div>
                        ); })}
                        <p class="muted">Gula ljuspelare visar vart du ska. Det du ska hämta plockar du upp genom att gå fram till det. Mitt i ett uppdrag kan något gå snett: då står det ⚠ och vad du ska göra.</p>
                        <p class="muted">Folk i byn: {NPCS.map((n) => n.name).join(', ')}.</p>
                    </div>
                ) : (
                    <div class="adv-log">
                        <div class="adv-item"><span><b>Ingen rustning</b></span><button class="adv-btn" disabled={!wear} onClick={() => commit({ ...adv.save, wear: '' })}>{wear ? 'Ta av' : 'Vald'}</button></div>
                        {ARMOURS.map((a) => {
                            const has = own.includes(a);
                            return (
                                <div class="adv-item">
                                    <span><b>{a.name}</b> {a.level ? `fås på nivå ${a.level}` : `säljs på ICA för ${a.price} kr`}</span>
                                    <button class="adv-btn" disabled={!has || wear === a.id} onClick={() => commit({ ...adv.save, wear: a.id })}>{wear === a.id ? 'På' : has ? 'Ta på' : '🔒'}</button>
                                </div>
                            );
                        })}
                    </div>
                )}
                <button class="adv-btn leave" onClick={() => { close(); hopOut(); }}>Hoppa ur till vanliga Liatorp</button>
            </section>
        );
    };
});

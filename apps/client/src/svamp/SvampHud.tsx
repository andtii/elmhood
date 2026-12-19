// Mushroom picking on screen: the basket under your name (zone A) once there is something in it or
// you stand at the stall, the stall's prompt (zone E, X), Ulla's panel (zone D: sell the basket at
// today's prices, the bigger basket and the mushroom book, where the forest is) and a short line at
// the top for a pick.
import { component } from 'sigx';
import { me } from '../state.ts';
import { environment } from '../sky/environment.ts';
import { PromptButton } from '../hud/PromptButton.tsx';
import { promptFree } from '../hud/promptFree.ts';
import { closePanel, isOpen, openPanel } from '../hud/panels.ts';
import { Icon } from '../hud/icons.tsx';
import { GOODS, buy, capacity, inBasket, offer, sellAll, type Good } from './basket.ts';
import { KINDS, countText, growing, nextSeason, pickingSeason } from './season.ts';
import { nearestForest } from './forests.ts';
import { SELLER } from './stall.ts';
import { commit, line, svamp, svampPress } from './store.ts';
import { coinSound } from './sound.ts';
import { getPaid, kronor, spend } from '../wallet/store.ts';
import './svamp.css';

const stop = (e: Event) => e.stopPropagation();
/** Opened at the stall: walking away closes it (opened from the corner chip, it stays). */
let atStall = false;
export const openStall = () => { svampPress.pressed = false; atStall = true; openPanel('svamp'); };

/** The prompt at the stall, the line at the top; X opens the panel (Player.tsx passes it on). */
export const SvampHud = component((ctx) => {
    const ui = promptFree(ctx, false, true);
    const tick = ctx.signal({ n: 0 });
    const timer = window.setInterval(() => {
        if (svampPress.pressed) { svampPress.pressed = false; if (svamp.near) openStall(); }
        if (!isOpen('svamp')) atStall = false;
        else if (atStall && !svamp.near) { closePanel('svamp'); atStall = false; }
        tick.n++;
    }, 200);
    ctx.onUnmounted(() => clearInterval(timer));
    return () => {
        void tick.n;
        const now = performance.now();
        return (
            <>
                {now < svamp.lineUntil && <div class="svamp-line" aria-live="polite">{svamp.line}</div>}
                {ui.free && svamp.near && !isOpen('svamp') && (
                    <PromptButton data={{ 'data-svamp': 'stall' }} text={inBasket(svamp.save) ? `🍄 Sälj svamp till ${SELLER.name}` : `🍄 Prata med ${SELLER.name}`} k="X" press={openStall} />
                )}
            </>
        );
    };
});

/** Zone A, under your name: the basket and the kronor. */
export const SvampCorner = component(() => () => {
    const s = svamp.save, n = inBasket(s);
    if (!n && !svamp.near) return null;
    return (
        <button class="chip svamp-chip" title="Svampkorgen" aria-label={`Svampkorgen: ${n} av ${capacity(s)}, ${kronor()} kr`} onClick={() => openPanel(isOpen('svamp') ? '' : 'svamp')}>
            <span>🧺 {n}/{capacity(s)}</span><span class="svamp-coins">{kronor()} kr</span>
        </button>
    );
});

/** Zone D: Ulla's stall. Selling and buying only at the stall; the basket and the tips anywhere. */
export const SvampPanel = component((ctx) => {
    const ui = ctx.signal({ why: '' });
    return () => {
        if (!isOpen('svamp')) return null;
        void svamp.version;
        const s = svamp.save, date = environment.date, rows = offer(s, date), total = rows.reduce((a, r) => a + r.sum, 0);
        const at = svamp.near, season = pickingSeason(date), now = growing(date).filter((k) => KINDS[k].price);
        const f = nearestForest(me.position.x, me.position.z);
        const close = () => { ui.why = ''; closePanel('svamp'); };
        const sell = () => {
            const r = sellAll(svamp.save, date);
            if (!r.count) return;
            commit(r.save); getPaid(r.got); coinSound(); ui.why = '';
            line(`Du sålde ${r.count} svampar för ${r.got} kr`, 3000);
        };
        const get = (g: Good) => {
            const b = buy(svamp.save, g, kronor());
            if (!b.ok) { ui.why = b.why; return; }
            if (!spend(b.price)) return;
            commit(b.save); coinSound(); ui.why = '';
            line(`Du köpte ${GOODS[g].name.toLowerCase()}`);
        };
        return (
            <section class="panel hud-menu svamp-panel" aria-label="Svampståndet" onPointerDown={stop}>
                <header class="menu-head">
                    <b>{at ? `${SELLER.name}s svampstånd` : 'Svampkorgen'}</b>
                    <span>{kronor()} kr · {inBasket(s)}/{capacity(s)} i korgen</span>
                    <button class="x" aria-label="Stäng" onClick={close}><Icon name="close" size={18} /></button>
                </header>
                {at && <p class="svamp-say">”{rows.length ? 'Fina svampar! Så här mycket ger jag för dem i dag.' : season ? 'Hej! Jag köper kantareller, trattkantareller och Karl Johan. Plocka i skogen och kom hit med korgen.' : 'Hej! Det växer ingen svamp nu. Kom tillbaka när det blivit sommar.'}”</p>}
                {rows.length > 0 && (
                    <div class="svamp-rows">
                        {rows.map((r) => <div class="svamp-row"><span>{countText(r.kind, r.n)}</span><span>{r.each} kr/st</span><b>{r.sum} kr</b></div>)}
                        <div class="svamp-row sum"><span>Totalt</span><span /><b>{total} kr</b></div>
                        {at ? <button class="svamp-btn go" onClick={sell}>Sälj allt för {total} kr</button> : <p class="muted">Sälj dem hos {SELLER.name} på Stortorget. Priserna ändras från dag till dag.</p>}
                    </div>
                )}
                {!rows.length && <p>{season ? 'Korgen är tom.' : `Svampsäsongen börjar ${nextSeason()}.`}{season && now.length > 0 && ` I skogen nu: ${now.map((k) => KINDS[k].plural).join(', ')}.`}</p>}
                {at && (
                    <div class="svamp-shop">
                        <h3>Köp av {SELLER.name}</h3>
                        {(Object.keys(GOODS) as Good[]).map((g) => (
                            <div class="svamp-item">
                                <span><b>{GOODS[g].name}</b> {GOODS[g].what}</span>
                                <button class="svamp-btn" disabled={s[g]} onClick={() => get(g)}>{s[g] ? 'Din' : `${GOODS[g].price} kr`}</button>
                            </div>
                        ))}
                        {ui.why && <p class="svamp-why">{ui.why}</p>}
                    </div>
                )}
                <div class="svamp-tips">
                    {season && <p>🌲 Närmaste svampskog: ungefär {f.m} m {f.way} härifrån. Svampen växer i granskog, tallskog och bland björkar, nära stammarna.</p>}
                    <p>Gå fram till en svamp så plockar du den. Den röda med vita prickar är flugsvamp: den är giftig och får stå kvar.</p>
                    <p class="muted">Varje dag växer det upp nya svampar. Det du plockat syns inte för dig igen samma dag, men andra kan hitta samma svamp. Korgen och kronorna sparas på den här enheten.</p>
                </div>
            </section>
        );
    };
});

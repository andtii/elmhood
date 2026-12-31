// "Vem är du i Älmhult?": the figure creator and wardrobe. A spinnable preview on the left, choices
// on the right (skin, hair style and colour, top and its colour, bottom and its colour, hat, hat &
// scarf colour, accessories, an animal along: pets/). "Slumpa fram" randomises everything, "Gå ut i byn" saves the look
// (on this device, and in the player's profile: net/profile.ts) and starts the game.
// Shown the first time you play; K opens it again (kuller/creatorState.ts).
import { hands } from '../input/playing.ts';
import { component } from 'sigx';
// only the Latin subsets (Swedish needs latin + latin-ext)
import '@fontsource/fredoka/latin-500.css';
import '@fontsource/fredoka/latin-ext-500.css';
import '@fontsource/fredoka/latin-600.css';
import '@fontsource/fredoka/latin-ext-600.css';
import '@fontsource/nunito/latin-400.css';
import '@fontsource/nunito/latin-ext-400.css';
import '@fontsource/nunito/latin-600.css';
import '@fontsource/nunito/latin-ext-600.css';
import './creator.css';
import {
    ACCESSORIES, BOTTOMS, HAIR, HATS, JACKET, KNIT, PETS, SKIN, STYLES, TOPS, TROUSERS, randomLook, draftLook, saveDraft, saveLook, savedLook, DEFAULT_LOOK,
    type Accessory, type CharacterLook, type Opt,
} from './look.ts';
import { saveProfileLook } from '../net/profile.ts';
import { makePreview } from './Preview.ts';
import { creator, closeCreator } from './creatorState.ts';
import { COSTUMES } from './costume.ts';
import { suit, setSuit } from '../heroes/suit.ts';
import { mayHave } from '@elmhood/protocol';
import { account } from '../account/store.ts';
import { heroDayAt } from '../heroes/day.ts';
import { serverNow } from '../net/clock.ts';
import { pressed } from '../start/times.ts';

type ColourKey = 'skin' | 'hair' | 'jacket' | 'trousers' | 'knit';

export const Creator = component((ctx) => {
    const st = ctx.signal({ look: { ...(draftLook() ?? savedLook() ?? DEFAULT_LOOK) } as CharacterLook });
    // hjältedagen (heroes/day.ts): the armour is one more choice here, only while the day lasts
    const heroDay = heroDayAt(serverNow());
    const dress = ctx.signal({ on: heroDay && suit.on });
    let preview: ReturnType<typeof makePreview> | null = null;
    document.exitPointerLock?.();

    const worn = () => (dress.on ? COSTUMES.rustning : undefined);
    const set = (next: CharacterLook) => { st.look = next; if (creator.first) saveDraft(next); preview?.setLook(next, worn()); };
    const wear = (on: boolean) => { dress.on = on; preview?.setLook(st.look, worn()); if (on) preview?.play('wave', 1.2); };
    const setColour = (key: ColourKey, v: string) => set({ ...st.look, [key]: v });
    const toggle = (a: Accessory) => {
        const on = st.look.accessories.includes(a);
        set({ ...st.look, accessories: on ? st.look.accessories.filter((x) => x !== a) : [...st.look.accessories, a] });
    };
    const shuffle = () => { set({ ...randomLook(Math.random, true), pet: st.look.pet }); preview?.express('forvanad', 0.9); };
    const go = () => {
        // (how long the start takes is counted from here: start/times.ts)
        if (creator.first) { saveDraft(null); pressed(); }
        saveLook(st.look); saveProfileLook(st.look); if (heroDay) setSuit(dress.on); closeCreator();
    };

    // keys typed here must not walk the player behind the creator
    const stop = (e: KeyboardEvent) => { e.stopPropagation(); if (e.key === 'Escape' && !creator.first) closeCreator(); };
    window.addEventListener('keydown', stop, true);
    window.addEventListener('keyup', stop as (e: KeyboardEvent) => void, true);
    ctx.onUnmounted(() => {
        window.removeEventListener('keydown', stop, true);
        window.removeEventListener('keyup', stop as (e: KeyboardEvent) => void, true);
        preview?.dispose(); preview = null;
    });

    const mount = (el: HTMLElement | null) => {
        if (!el || preview) return;
        preview = makePreview(el);
        preview.setLook(st.look, worn());
        preview.play('wave', 1.6);
    };

    const swatches = (key: ColourKey, opts: { value: string; label: string }[]) => (
        <div class="kc-swatches" role="radiogroup">
            {opts.map((o) => (
                <button
                    type="button"
                    role="radio"
                    aria-checked={st.look[key] === o.value}
                    aria-label={o.label}
                    title={o.label}
                    class={st.look[key] === o.value ? 'kc-swatch on' : 'kc-swatch'}
                    style={{ background: o.value }}
                    onClick={() => setColour(key, o.value)}
                />
            ))}
        </div>
    );

    type KindKey = 'style' | 'top' | 'bottom' | 'hat';
    const pills = <T extends string>(key: KindKey, opts: Opt<T>[]) => (
        <div class="kc-pills" role="radiogroup">
            {opts.map((o) => (
                <button type="button" role="radio" aria-checked={st.look[key] === o.value} class={st.look[key] === o.value ? 'kc-pill on' : 'kc-pill'}
                    data-kind={key} data-value={o.value}
                    onClick={() => set({ ...st.look, [key]: o.value })}>{o.label}</button>
            ))}
        </div>
    );

    return () => {
        const l = st.look;
        return (
            <div class="kc">
                <div class="kc-left">
                    <p class="kc-eyebrow">Skapa din figur</p>
                    <h1>Vem är du i Älmhult?</h1>
                    <div class="kc-preview" ref={mount} title="Dra för att snurra" />
                    <div class="kc-actions">
                        <button type="button" class="kc-btn kc-shuffle" aria-label="Slumpa fram" onClick={shuffle}>
                            <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M16 3h5v5M4 20 21 3M21 16v5h-5M15 15l6 6M4 4l5 5" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" /></svg>
                            Slumpa fram
                        </button>
                        <button type="button" class="kc-btn kc-go" onClick={go}>Gå ut i byn</button>
                    </div>
                </div>
                <div class="kc-right">
                    {heroDay && <h2>Dräkt <span class="kc-tag">bara under hjältedagen</span></h2>}
                    {heroDay && (
                        <div class="kc-pills" role="radiogroup">
                            {([[false, 'Ingen'], [true, 'Rustning']] as const).map(([on, label]) => (
                                <button type="button" role="radio" aria-checked={dress.on === on} class={dress.on === on ? 'kc-pill on' : 'kc-pill'}
                                    data-kind="costume" data-value={on ? 'rustning' : 'none'}
                                    onClick={() => wear(on)}>{label}</button>
                            ))}
                        </div>
                    )}
                    <h2>Hudton</h2>
                    {swatches('skin', SKIN)}
                    <h2>Frisyr</h2>
                    {pills('style', STYLES)}
                    <h2>Hårfärg</h2>
                    {swatches('hair', HAIR)}
                    <h2>Överdel</h2>
                    {pills('top', TOPS)}
                    {swatches('jacket', JACKET)}
                    <h2>Underdel</h2>
                    {pills('bottom', BOTTOMS)}
                    {swatches('trousers', TROUSERS)}
                    <h2>Huvudbonad</h2>
                    {pills('hat', HATS)}
                    <h2>{l.hat === 'none' ? 'Halsduk' : 'Huvudbonad och halsduk'}</h2>
                    {swatches('knit', KNIT)}
                    <h2>Tillbehör</h2>
                    <div class="kc-pills">
                        {ACCESSORIES.map((o) => (
                            <button type="button" aria-pressed={l.accessories.includes(o.value)} class={l.accessories.includes(o.value) ? 'kc-pill on' : 'kc-pill'}
                                onClick={() => toggle(o.value)}>{o.label}</button>
                        ))}
                    </div>
                    <h2>Djur som följer dig</h2>
                    <div class="kc-pills" role="radiogroup">
                        {PETS.filter((o) => !account.info || mayHave(o.value, account.info.pet ?? '')).map((o) => (
                            <button type="button" role="radio" aria-checked={(l.pet ?? 'none') === o.value} class={(l.pet ?? 'none') === o.value ? 'kc-pill on' : 'kc-pill'}
                                data-kind="pet" data-value={o.value}
                                onClick={() => set({ ...st.look, pet: o.value })}>{o.label}</button>
                        ))}
                    </div>
                    {(l.pet === 'dog' || l.pet === 'cat') && <p class="kc-note">Pälsen får samma färg som ditt hår.</p>}
                    <p class="kc-note">Du kan byta när du vill: välj Figur i menyn{hands() === 'keys' ? ' eller tryck på K' : ''}.</p>
                </div>
            </div>
        );
    };
});

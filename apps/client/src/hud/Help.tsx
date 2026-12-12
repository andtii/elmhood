// Help (H, or Hjälp in the menu): every key, or on a touch screen what the fingers do. It
// replaces the long key line the HUD used to show all the time.
import { component } from 'sigx';
import { TOUCH } from '../device.ts';
import { VOICE } from '../config.ts';
import { Icon } from './icons.tsx';
import { closePanel, isOpen } from './panels.ts';

const TALK = VOICE.talkKey.replace(/^Key/, '');
const KEYS: [string, string][] = [
    ['Klick', 'styr med musen (Esc släpper)'], ['W', 'gå'], ['A / D', 'vänd'], ['S', 'vänd om'], ['Shift', 'spring'],
    ['Mellanslag', 'hoppa'], ['V', 'kameran: första / tredje person'], ['F', 'flyg (Mellanslag / C upp och ner)'],
    ['E', 'hälsa och gester'], ['R', 'plocka upp / kasta'], ['X', 'cykla; i ett ställ: ställ cykeln (S bromsar, Shift fortare); vid vattentornet: hissen, fallskärmen och vingarna'], [TALK, 'håll för att prata'], [VOICE.openKey.replace(/^Key/, ''), 'öppen mikrofon på / av: alla nära hör dig utan att du håller ' + TALK], ['Enter', 'sök adress (i en chatt: skriv)'],
    ['M', 'karta'], ['T', 'tåg'], ['B', 'buss'], ['L', 'spel: discgolf, kurragömma'], ['Y', 'radio: nästa kanal (och av)'], ['J', 'gå med i en lek'], ['C', 'chatta med dem som står nära'], ['K', 'ändra figur'],
    ['Discgolf', 'håll Mellanslag eller musknappen och släpp; Z / X vinkeln, 1–6 disc, F bakhand / forehand'],
    ['N', 'sätt upp en lapp, eller din prick (i Idéverkstan)'], ['O', 'evenemang (vid skärmen på Stortorget), dit nyheten är (i Idéverkstan)'], ['P', 'fotoläge'], ['F3', 'felsökning'], ['H', 'den här hjälpen'],
];
const TOUCHES: [string, string][] = [
    ['Dra till vänster', 'gå'], ['Dra till höger', 'titta runt'], ['Hoppa', 'hoppa (flygande: upp)'], ['Spring', 'spring på / av'],
    ['Mikrofonen', 'håll för att prata (med öppen mikrofon: tryck för att stänga av den)'], ['Öppen', 'öppen mikrofon på / av: alla nära hör dig utan att du håller'], ['Smilet', 'hälsa och gester'], ['Nära någon', 'Chatta: skriv till varandra'], ['Nära en cykel', 'Cykla: spaken styr, dra den bakåt för att bromsa'], ['Karta', 'hela staden, hoppa till någon'], ['Skärmen på Stortorget', 'gå fram till den: Öppna evenemang'], ['Vattentornet', 'hissen upp vid dörren; på taket fallskärm eller vingar: hoppa från kanten, spaken styr'],
    ['Discgolf', 'dra discen bakåt och släpp: längden är kraften, i sidled vinkeln; byt disc i väskan; hålets skylt öppnar protokollet'],
    ['Meny', 'tåg, buss, lekar, radio, figur, flyg, kamera, fotoläge'],
];

export const Help = component(() => () => {
    if (!isOpen('help')) return null;
    const rows = TOUCH ? TOUCHES : KEYS;
    return (
        <section class="panel hud-help" aria-label="Hjälp" onPointerDown={(e: Event) => e.stopPropagation()}>
            <header class="menu-head"><b>{TOUCH ? 'Så spelar du' : 'Tangenter'}</b><button class="x" aria-label="Stäng" onClick={() => closePanel('help')}><Icon name="close" size={18} /></button></header>
            <dl class="help-keys">{rows.map(([k, what]) => <><dt><kbd>{k}</kbd></dt><dd>{what}</dd></>)}</dl>
        </section>
    );
});

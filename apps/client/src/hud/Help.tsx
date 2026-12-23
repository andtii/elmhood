// Help (H, or Hjälp in the menu): every key, or on a touch screen what the fingers do. It
// replaces the long key line the HUD used to show all the time.
import { component } from 'sigx';
import { VOICE } from '../config.ts';
import type { Shown } from '../input/names.ts';
import { btn, hands } from '../input/playing.ts';
import { Icon } from './icons.tsx';
import { closePanel, isOpen } from './panels.ts';
import { mayFly } from '../account/members.ts';

const MIC = VOICE.micKey.replace(/^Key/, '');
const KEYS: [string, string][] = [
    ['Klick', 'styr med musen (Esc släpper)'], ['W', 'gå'], ['A / D', 'vänd'], ['S', 'vänd om'], ['Shift', 'spring'],
    ['Mellanslag', 'hoppa'], ['V', 'kameran: första / tredje person; i buss och tåg: se utifrån'], ['F', 'flyg (Mellanslag / C upp och ner)'],
    ['E', 'hälsa och gester'], ['Q', 'ficklampan på / av, när det är mörkt'], ['R', 'plocka upp / kasta; på Idéväggen: flytta din lapp'], ['X', 'cykla; i ett ställ: ställ cykeln (S bromsar, Shift fortare); vid vattentornet: hissen, fallskärmen och vingarna'], [MIC, 'mikrofonen på / av: de som står nära hör dig, i ett spel de som är med, i ett samtal de du ringt'], ['0', 'allt ljud på / av, utom röster'], ['Enter', 'sök adress (i en chatt: skriv)'],
    ['M', 'karta'], ['T', 'tåg'], ['B', 'buss'], ['X, Z', 'vid ett tåg eller en buss: stig på, sätt dig'], ['L', 'spel: discgolf, kurragömma'], ['Y', 'radio: nästa kanal (och av)'], ['I', 'musik: spellistor, gillade låtar, kö'], ['J', 'gå med i en lek'], ['C', 'chatta med dem som står nära'], ['K', 'ändra figur'],
    ['Tågen', 'går efter Trafikverkets tider; godstågen finns inte i öppna data, så när de kommer är påhittat'],
    ['Discgolf', 'dra i bilden för att sikta, dra discen bakåt och släpp eller håll Mellanslag för kraftmätaren. Z / X vinkeln, 1–6 disc, F bakhand / forehand'],
    ['Bräda', 'X vid stället i skateparken: välj skateboard, longboard eller sparkcykel; W skjut på, S bromsa, A / D styr, Mellanslag håll och släpp: ollie, F flip (med A / D: heelflip, shove-it), G grab, X kliv av, R lägg ner den'],
    ['Studsmatta', 'X vid en i en trädgård (eller hoppa upp på den): Mellanslag precis när du landar tar dig högre, W / S i luften: volt, A / D: snurr, X kliv av'],
    ['N', 'sätt upp en lapp, eller din prick (i Idéverkstan)'], ['O', 'evenemang (vid skärmen på Stortorget), dit nyheten är (i Idéverkstan)'], ['P', 'fotoläge'], ['E', 'hälsa, dansa eller ta en selfie'], ['F3', 'felsökning'], ['H', 'den här hjälpen'],
];
const TOUCHES: [string, string][] = [
    ['Dra till vänster', 'gå'], ['Dra till höger', 'titta runt'], ['Hoppa', 'hoppa (flygande: upp)'], ['Spring', 'spring på / av'],
    ['Mikrofonen', 'tryck: på (grön: de som står nära hör dig, i ett spel de som är med) / av'], ['I ett spel', 'uppe till höger: mikrofonen (och vem du pratar med), ljudet, menyn och Lämna'], ['Smilet', 'hälsa och gester'], ['Ficklampan', 'på / av: knappen kommer när det är mörkt'], ['Nära någon', 'Chatta: skriv till varandra'], ['Nära en cykel', 'Cykla: spaken styr, dra den bakåt för att bromsa'], ['Karta', 'hela staden, hoppa till någon'], ['Skärmen på Stortorget', 'gå fram till den: Öppna evenemang'], ['Vattentornet', 'hissen upp vid dörren; på taket fallskärm eller vingar: hoppa från kanten, spaken styr'],
    ['Tågen', 'går efter Trafikverkets tider; godstågen finns inte i öppna data, så när de kommer är påhittat'],
    ['Discgolf', 'dra discen bakåt och släpp: längden är kraften, i sidled vinkeln; byt disc i väskan; hålets skylt öppnar protokollet'],
    ['Bräda', 'Välj bräda vid stället i skateparken; spaken styr och skjuter på, Hoppa: ollie (håll för högre), Trick: flip, Kliv av'],
    ['Studsmatta', 'Hoppa studsmatta vid en i en trädgård; tryck Hoppa precis när du landar för att komma högre, dra spaken i luften: volt och snurr'],
    ['Meny', 'tåg, buss, lekar, radio, musik, figur, flyg, kamera, fotoläge'],
];

/** On a hand controller: the button, and what it does. */
const PADS: [Shown[], string][] = [
    [['LStick'], 'gå, köra, åka'], [['RStick'], 'titta runt'], [['A'], 'hoppa; i menyer: välj'], [['LB'], 'spring (håll in)'],
    [['RB'], 'det som står på knappen nere på skärmen: cykla, stig på, kliv av'], [['X'], 'plocka upp och kasta; annars samma som knappen före'],
    [['Y'], 'den andra knappen på skärmen: sätt dig, prata, chatta. Annars byts kameran; i buss och tåg: se utifrån'], [['B'], 'stäng, tillbaka'],
    [['Back'], 'karta: vänster spak flyttar, avtryckarna zoomar'], [['Start'], 'menyn, med Spel överst'],
    [['Up'], 'ficklampan, när det är mörkt'], [['Left'], 'hälsa och gester'], [['Right'], 'mikrofonen på / av'], [['Down'], 'ta en selfie'],
];

export const Help = component(() => () => {
    if (!isOpen('help')) return null;
    // flying is an admin's: nobody else is told of it
    const by = hands();
    const rows = (by === 'pad' ? PADS.map(([b, w]): [string, string] => [b.map(btn).join(' '), w]) : by === 'touch' ? TOUCHES : KEYS).filter(([k]) => mayFly() || k !== 'F').map(([k, w]): [string, string] => [k, mayFly() ? w : w.replace(' (flygande: upp)', '').replace(', flyg,', ',')]);
    return (
        <section class="panel hud-help" aria-label="Hjälp" onPointerDown={(e: Event) => e.stopPropagation()}>
            <header class="menu-head"><b>{by === 'keys' ? 'Tangenter' : by === 'pad' ? 'Handkontrollen' : 'Så spelar du'}</b><button class="x" aria-label="Stäng" onClick={() => closePanel('help')}><Icon name="close" size={18} /></button></header>
            <dl class="help-keys">{rows.map(([k, what]) => <><dt><kbd>{k}</kbd></dt><dd>{what}</dd></>)}</dl>
        </section>
    );
});

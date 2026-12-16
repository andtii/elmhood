// Where the time went in a load test, in Swedish: the bottleneck by the run's own figures, and every
// step behind it (docs/design/load-test.md, "The steps"). Pure, tested.
import { decimals, ms, percent } from '../../protocol/src/amounts.ts';
import type { Run } from './runTypes.ts';
import { bottleneck, processorOf, stoodStill, type Beat, type Neck, type Three } from './steps.ts';

const NECKS: Record<Exclude<Neck, 'none' | 'unsure' | 'test'>, string> = {
    still: 'servern stod still, den fick ingen processor', queue: 'kö inuti servern', work: 'serverns arbete med uppdateringarna',
    receiver: 'servern väntade på en spelare som inte tar emot', way: 'vägen mellan servern och spelarna',
};
const SIGNS: Record<string, string> = { kernel: 'kärnans egen räkning', steal: 'tid som togs från maskinen', clock: 'klockan mot processortiden', '': 'inget' };
const STEPS = ['arbete', 'stod still mitt i', 'började sent', 'väntade på en mottagare', 'på väg ut ur servern', 'vägen'];

/** How much processor the server used and was without. */
function processorText(r: Run): string {
    const { held, used, gets } = processorOf(r), more = gets > 0 && used > gets;
    return `Servern räknar till ${used < 0 ? 'okänd tid' : ms(used)} processor i sekunden ${gets < 0 ? '(hur mycket den får är okänt)' : `av de ${decimals(gets)} den får${more ? ' (tid då den stod still är med)' : ''}`}${held < 0 ? ', och hur ofta den hölls tillbaka syns inte inifrån' : ` och hölls tillbaka ${percent(held)} av tiden`}`;
}

/** "Flaskhals: ..." with its part of the lateness; what isn't known isn't said. */
export function neckText(r: Run): string {
    const b = bottleneck(r);
    switch (b.neck) {
        case 'none': return `Flaskhals: ingen, den senaste tjugondelen kom i snitt ${ms(b.late)} sent`;
        case 'unsure': if (b.but) return `Flaskhals: går inte att säga. ${ms(b.ms)} av ${ms(b.late)} ser ut att vara ${NECKS[b.but as keyof typeof NECKS]}, men servern stod också still (${SIGNS[stoodStill(r)]}), och det gör allt annat sent. ${processorText(r)}`;
            return `Flaskhals: går inte att säga${b.late ? `, inget steg har över hälften av ${ms(b.late)}` : ', servern berättar inte om stegen'}`;
        case 'test': return 'Flaskhals: går inte att säga, testet hann inte med sig självt';
        case 'still': if (processorOf(r).spent) return `Flaskhals: processorn räcker inte. ${processorText(r)}. ${ms(b.ms)} av ${ms(b.late)} syns inne i servern, resten på vägen, men då kommer allt sent`;
            return `Flaskhals: ${NECKS.still}, ${ms(b.ms)} av ${ms(b.late)}. ${processorText(r)}`;
        default: return `Flaskhals: ${NECKS[b.neck]}, ${ms(b.ms)} av ${ms(b.late)}`;
    }
}

const three = (t: Three) => (t[0] < 0 ? '-' : t.map(decimals).join(' / '));
/** Rows of figures side by side. */
function table(rows: string[][], right = true): string[] {
    const wide = rows[0]!.map((_, i) => Math.max(...rows.map((l) => l[i]!.length)));
    return rows.map((l) => l.map((c, i) => (i && right ? c.padStart(wide[i]!) : c.padEnd(wide[i]!))).join('  ').trimEnd());
}

/** The mean over the beats with everybody in, the longest of them all. */
function over(beats: readonly Beat[], pick: (b: Beat) => Three): Three {
    const t = beats.map(pick).filter((x) => x[0] >= 0);
    return t.length ? [t.reduce((a, x) => a + x[0], 0) / t.length, Math.max(...t.map((x) => x[1])), Math.max(...t.map((x) => x[2]))] : [-1, -1, -1];
}

/** There and back, by the test's own clock, beat by beat; and whether what came later and later was the way or the clocks. None in runs from before it was measured. */
function tripLines(r: Run): string[] {
    const trips = r.rows.filter((x) => x.trip).map((x) => x.trip!), real = r.rows.flatMap((x) => (x.beat?.real && x.beat.real[0] >= 0 ? [x.beat] : []));
    if (!trips.length) return [];
    const list = (pick: (t: (typeof trips)[0]) => number | null) => trips.map((t) => { const v = pick(t); return v === null ? '-' : String(Math.round(v)); }).join(' ');
    return [
        'Tur och retur mellan testet och servern, var femte sekund från början (en klocka: testets; tiden hos servern är borträknad)',
        ...table([['  snabbast', list((t) => t.round[0])], ['  hälften', list((t) => t.round[1])], ['  95 %', list((t) => t.round[2])]], false),
        'Snabbaste vägen, mot anslutningens första sekunder (två klockor: går de isär blir den ena så mycket längre som den andra kortare)',
        ...table([['  ut till spelaren', list((t) => t.out)], ['  in till servern', list((t) => t.in)]], false),
        `Riktiga spelares tur och retur, snitt / 95 % / längst (en klocka: serverns): ${three(over(real, (b) => b.real!))}`,
    ];
}
/** Which figures mix the server's clock with the test's; and in runs from before the way was held to one, that they may say too much. */
const CLOCKS = 'Hur sent uppdateringarna kom ("sent 50", "sent 95", den senaste tjugondelen och så flaskhalsen) är tiden inne i servern, med serverns klocka, och vägen, som aldrig räknas längre än tur och retur blev med testets klocka. Två klockor, serverns mot testets, har bara spelarnas nytt på väg in och snabbaste vägen ut och in: går klockorna isär växer de utan att något är sent.';
const TWO_CLOCKS = 'Två klockor, serverns mot testets: hur sent uppdateringarna kom ("sent 50", "sent 95", den senaste tjugondelen och så flaskhalsen), "vägen" och spelarnas nytt på väg in. De kan vara mycket för höga i det här testet: en enda felaktig avläsning av en klocka räckte, eller att klockorna gick isär. Allt annat är mätt med en klocka: det inne i servern med serverns.';

/** The steps of a run, for its report; none when the server didn't tell of them. */
export function stepLines(r: Run): string[] {
    const beats = r.rows.filter((x) => x.beat && x.at > r.setup.arrive + 10).map((x) => x.beat!), s = r.latestSteps;
    if (!s || !beats.length) return [];
    const mean = (pick: (b: Beat) => number) => beats.reduce((a, b) => a + pick(b), 0) / beats.length, sec = (pick: (b: Beat) => number) => (beats.some((b) => pick(b) < 0) ? 'okänt' : decimals(mean(pick)));
    const names = [...new Set(beats.flatMap((b) => b.parts.map((p) => p[0])))], threads = [...new Set(beats.flatMap((b) => b.threads.map((t) => t[0])))];
    const part = (b: Beat, n: string) => b.parts.find((p) => p[0] === n) ?? [n, 0, 0, 0], thread = (b: Beat, n: string) => b.threads.find((t) => t[0] === n) ?? [n, 0, 0, 0];
    const queue = (pick: (b: Beat) => number) => { const v = Math.max(...beats.map(pick)); return v < 0 ? 'okänt' : `${decimals(v / 1024)} kB`; };
    return [
        `Den senaste tjugondelen, i snitt ${ms(s.reduce((a, b) => a + b, 0))}: ${STEPS.map((n, i) => `${n} ${decimals(s[i]!)}`).join(', ')}`,
        r.held ? CLOCKS : TWO_CLOCKS,
        ...tripLines(r),
        `Att servern stod still syns av: ${SIGNS[stoodStill(r)]}`,
        ...table([
            ['Varje uppdatering, snitt / 95 % / längst', 'ms'],
            ['  skulle börja till började', three(over(beats, (b) => b.late))], ['  på klockan', three(over(beats, (b) => b.work))], ['  i processortid', three(over(beats, (b) => b.cpu))],
            ['  väntan på mottagare', three(over(beats, (b) => b.waited))], ['  på väg ut ur servern', three(over(beats, (b) => b.writing))], ['  spelarnas nytt, på väg in (två klockor)', three(over(beats, (b) => b.news))],
        ]),
        ...table([['Delar, per uppdatering', 'klocka', 'processor', 'längst'], ...names.map((n) => [`  ${n}`, mean((b) => part(b, n)[1]).toFixed(2), mean((b) => part(b, n)[2]).toFixed(2), decimals(Math.max(...beats.map((b) => part(b, n)[3])))])]),
        ...table([
            ['Processortid, ms per sekund', 'kör', 'redo men får vänta'], ['  hela servern', sec((b) => b.processSec), ''],
            ['  varav uppdateringarna', sec((b) => (b.cpu[0] < 0 ? -1 : b.cpu[0] * 15)), ''], ['  varav att läsa meddelanden', sec((b) => b.readCpuSec), ''], ['  varav mätningen själv', sec((b) => b.costSec), ''], ['  i systemets kärna (nätet, klockor, att väcka trådar)', sec((b) => b.systemSec ?? -1), ''],
            ...threads.map((n) => [`  trådar ${n}, ${Math.max(...beats.map((b) => thread(b, n)[1]))} st`, sec((b) => thread(b, n)[2]), sec((b) => thread(b, n)[3])]),
        ]),
        `Maskinen visar ${beats[0]!.cores < 0 ? 'okänt antal' : beats[0]!.cores} processorer, och Velt räknar med ${beats[0]!.workers} arbetstrådar. Tid som togs från den: ${sec((b) => b.stealSec)} ms per sekund. Låg i nätverkets köer, som mest: ${queue((b) => b.unsent)} ut, ${queue((b) => b.unread)} in.`,
    ];
}

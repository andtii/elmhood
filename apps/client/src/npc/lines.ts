// What villagers say when you talk to them (E, or tap the bubble). Short lines, picked by what
// they are doing and the time of day. Edit freely: nothing else depends on the wording.
import type { Doing, Role } from './plan.ts';

export const LINES = {
    morning: ['God morgon!', 'Hinner jag till tåget, tror du?', 'Kaffe först, sen allt annat.', 'Kallt i morse, va?'],
    day: ['Hej hej!', 'Fin dag att vara ute.', 'Har du varit nere vid Möckeln?', 'Jag ska bara handla lite.'],
    afternoon: ['Skönt att vara hemma igen.', 'Tåget var i tid idag!', 'Snart dags för middag.'],
    evening: ['God kväll.', 'Det har blivit mörkt tidigt nu.', 'Sista tåget brukar komma strax.'],
    wait: ['Jag väntar på tåget.', 'Det ska komma vilken minut som helst.', 'Hoppas det inte är försenat.'],
    sit: ['Jag vilar benen en stund.', 'Här sitter man bra.', 'Titta, en ekorre!'],
    shop: ['Bara fönstershoppar.', 'De har rea idag.', 'Jag letar efter vantar.'],
    play: ['Kom och lek!', 'Kull! Du har den!', 'Jag kan hoppa jättehögt.'],
    dog: ['Han vill bara hälsa.', 'Vi går vår vanliga runda.', 'Sitt! ... nej, han lyssnar aldrig.'],
    cold: ['Brr, vad kallt det är!', 'Jag skulle ha tagit vantar.'],
    walk: ['Hej! Jag har lite bråttom.', 'Hej, vi ses!'],
} as const;

/** A line for this villager now; `n` steps through the choices so repeat talks differ. */
export function lineFor(role: Role, doing: Doing, hour: number, n: number): string {
    const pick = (k: keyof typeof LINES) => LINES[k][n % LINES[k].length];
    if (role === 'dogwalker' && n % 2 === 0) return pick('dog');
    if (doing === 'wait') return pick('wait');
    if (doing === 'sit') return pick('sit');
    if (doing === 'shop') return pick('shop');
    if (doing === 'play') return pick('play');
    if (doing === 'walk' && n % 3 === 0) return pick('walk');
    if (n % 5 === 4) return pick('cold');
    return pick(hour < 10 ? 'morning' : hour < 15 ? 'day' : hour < 19 ? 'afternoon' : 'evening');
}

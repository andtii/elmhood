// The group's screen on Paradisfjället (group.ts), in the mountain's own look: who is in it and who is ready, which race,
// how the last one went, and the start. The riders themselves stand in a row behind it.
import { MOST, order, RACES, riding, type Member } from './group.ts';

export type Does = { ready(): void; start(): void; race(n: number): void; leave(): void };
const safe = (s: string) => { const e = document.createElement('i'); e.textContent = s; return e.innerHTML; };
export const nth = (n: number) => `${n}:${n < 3 ? 'a' : 'e'}`;
export const whose = (name: string) => `${name}${/[sxz]$/i.test(name) ? '' : 's'} grupp`;
const called = (m: Member) => (m.me ? 'Du' : safe(m.name));

/** How a race went, or goes. */
export function results(all: readonly Member[], go: number, clock: (t: number) => string): string {
    const l = order(all, go); if (!l.length) return '';
    let n = 0; return `<section class="bg-went" aria-label="Senaste loppet"><h2>${l.some((m) => riding(m, go)) ? 'Loppet pågår' : 'Så gick det'}</h2><ol>${l.map((m) => `<li class="${m.me ? 'me' : ''}"><i>${m.part.time > 0 ? ++n : ''}</i><span>${called(m)}</span><q>${m.part.time > 0 ? clock(m.part.time / 100) : m.part.time < 0 ? 'bröt' : 'åker'}</q></li>`).join('')}</ol></section>`;
}

/** The whole screen as it is now: `all`, the one who leads first. */
export function lobby(all: readonly Member[], go: number, clock: (t: number) => string, online: boolean): string {
    const lead = all[0]!, me = all.find((m) => m.me)!, mine = lead.me, others = all.filter((m) => m !== lead), ready = others.filter((m) => m.part.ready).length, out = others.filter((m) => riding(m, go)), course = lead.part.course;
    const say = !online ? 'Ingen kontakt med servern just nu.' : mine ? (!others.length ? 'De andra hittar gruppen under Med andra i menyn.' : out.length ? `${out.length === 1 ? `${safe(out[0]!.name)} åker` : `${out.length} åker`} fortfarande.` : ready === others.length ? 'Alla är redo.' : `${ready} av ${others.length} är redo.`) : `Väntar på att ${safe(lead.name)} startar.`;
    return `<div class="bg-title"><h1>${mine ? 'Din grupp' : safe(whose(lead.name))}</h1><p aria-live="polite">${say}</p></div>
        <ul class="bg-crew" aria-label="Åkare i gruppen">${all.map((m) => `<li class="${m === lead || m.part.ready ? 'ready' : ''}"><i></i><b>${called(m)}</b><span>${m.board ? 'Snowboard' : 'Skidor'}</span><q>${riding(m, go) && !m.me ? 'åker' : m === lead ? 'startar loppet' : m.part.ready ? 'redo' : 'väntar'}</q></li>`).join('')}${all.length < MOST ? `<li class="free"><i></i><span>${MOST - all.length} ${all.length === MOST - 1 ? 'plats' : 'platser'} kvar</span></li>` : ''}</ul>
        ${mine ? `<div class="bg-races" role="group" aria-label="Lopp">${RACES.map((r, i) => `<button data-do="race" data-n="${i}" class="${i === course ? 'on' : ''}" aria-pressed="${i === course}"><b>${r.name}</b><span>${r.text}</span></button>`).join('')}</div>` : `<div class="bg-races"><p><b>${RACES[course]!.name}</b><span>${RACES[course]!.text}</span></p></div>`}
        <div class="bg-row">${mine ? `<button class="bg-go" data-do="start"${online ? '' : ' disabled'}>${!others.length ? 'Starta ensam' : ready < others.length ? 'Starta ändå' : 'Starta'}</button>` : `<button class="bg-go${me.part.ready ? ' yes' : ''}" data-do="ready" aria-pressed="${me.part.ready}">${me.part.ready ? 'Redo' : 'Jag är redo'}</button>`}<button class="bg-second" data-do="leave">Lämna gruppen</button></div>
        ${results(all, go, clock)}`;
}

/** Puts `html` in `into` if it is new, and keeps the button one is at. */
export function show(into: HTMLElement, html: string, was: string, does: Does): string {
    if (html === was) return was;
    const key = (b: Element | null) => (b instanceof HTMLElement && b.dataset.do ? `${b.dataset.do}${b.dataset.n ?? ''}` : ''), at = into.contains(document.activeElement) ? key(document.activeElement) : '';
    into.innerHTML = html;
    into.querySelectorAll<HTMLElement>('[data-do]').forEach((b) => { b.addEventListener('click', () => { const d = b.dataset.do as keyof Does; if (d === 'race') does.race(Number(b.dataset.n)); else does[d](); }); if (at && key(b) === at) b.focus({ preventScroll: true }); });
    return html;
}

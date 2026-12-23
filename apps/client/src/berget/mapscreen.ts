// The mountain's map: the mountain itself seen from over the valley, the runs drawn on it, and the places one
// can set off from, in a list and on the mountain. What there is to win stands by each, with one's best.
import type { Medal } from './race.ts';
import { RUNS, slideX, TOWN } from './terrain.ts';
import { AVALANCHE, STARTS, type Start } from './tricks.ts';
import type { MountainView } from './view/scene.ts';

/** What one has done in a race or a contest: its name, the best so far, the medal for it. */
export type Done = { name: string; best: string; medal: Medal };
const INK = ['#c8410a', '#1557c8', '#0e7a4b', '#7a2fa0'], NAMES = ['utan medalj', 'brons', 'silver', 'guld'];

export function makeMapScreen(view: MountainView, into: HTMLElement, done: (id: string) => Done, go: (s: Start) => void, back: () => void) {
    into.className = 'bg-over bg-map';
    into.innerHTML = `<svg class="bg-runs" aria-hidden="true"></svg><div class="bg-list"><div class="bg-title"><h1>Fjällkarta</h1><p>Välj var du vill börja.</p></div>
        <ol>${STARTS.map((s, i) => `<li><button data-start="${i}"><i>${i + 1}</i><span><b>${s.name}</b>${s.text}${s.goals.map(done).map((d) => `<em><u class="m${d.medal}" title="${NAMES[d.medal]}"></u>${d.name}<q>${d.best || 'inte provat'}</q></em>`).join('')}</span></button></li>`).join('')}</ol>
        <button class="bg-return">Tillbaka</button></div>`;
    const svg = into.querySelector('svg')!, buttons = [...into.querySelectorAll<HTMLElement>('[data-start]')];
    const mark = (i: number) => { buttons.forEach((b, k) => b.classList.toggle('on', k === i)); svg.querySelectorAll('[data-at]').forEach((g) => g.classList.toggle('on', Number((g as SVGElement).dataset.at) === i)); };
    buttons.forEach((b, i) => { b.addEventListener('click', () => go(STARTS[i]!)); b.addEventListener('pointerenter', () => mark(i)); b.addEventListener('focus', () => mark(i)); });
    into.querySelector('.bg-return')!.addEventListener('click', back);
    /** Drawn again when the page changes size. */
    const draw = () => {
        view.mapCam(); svg.setAttribute('viewBox', `0 0 ${into.clientWidth} ${into.clientHeight}`);
        const runs = RUNS.map((r, i) => {
            if (r.x === slideX && !AVALANCHE) return '';
            // what a ridge hides is dotted
            const seen: string[] = [], behind: string[] = []; let was: { x: number; y: number; hidden: boolean } | null = null;
            for (let z = r.z0; z <= r.z1; z += 14) { const p = view.onPage(r.x(z), z, 3); if (was) (p.hidden || was.hidden ? behind : seen).push(`M${was.x.toFixed(1)} ${was.y.toFixed(1)}L${p.x.toFixed(1)} ${p.y.toFixed(1)}`); was = p; }
            return `<g stroke="${INK[i]}"><path class="case" d="${seen.join('')}"/><path d="${seen.join('')}"/><path class="behind" d="${behind.join('')}"/></g>`;
        }).reverse().join(''); // (the piste over the others, which leave it and come back to it)
        const word = (x: number, z: number, up: number, t: string) => { const p = view.onPage(x, z, up); return `<text class="place" x="${p.x}" y="${p.y}">${t}</text>`; };
        const spots = STARTS.map((s, i) => { const p = view.onPage(s.x, s.z, 4); return `<g data-at="${i}" transform="translate(${p.x.toFixed(1)} ${p.y.toFixed(1)})"><circle r="17"/><text>${i + 1}</text></g>`; }).join('');
        svg.innerHTML = runs + word(TOWN.x + 190, 2125, 0, 'OakValley Ski resort') + spots;
        svg.querySelectorAll<SVGElement>('[data-at]').forEach((g) => { const i = Number(g.dataset.at); g.addEventListener('click', () => go(STARTS[i]!)); g.addEventListener('pointerenter', () => mark(i)); });
    };
    draw(); return { draw };
}

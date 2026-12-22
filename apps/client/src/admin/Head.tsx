// The top of every page in the admin page: its title, a line about it and what stands beside it; and
// on a phone or a tablet, where the menu is folded away, its section's pages as tabs.
import type { JSXElement } from 'sigx';
import { PAGES, sectionsFor, type Page } from './pages.ts';
import type { Counts } from './Menu.tsx';

export function head(o: { page: Page; admin: boolean; sub?: string; beside?: JSXElement; counts?: Counts }) {
    const pages = sectionsFor(o.admin).find((s) => s.pages.includes(o.page))?.pages ?? [];
    return <>
        <header class="ad-head"><div><h1>{PAGES[o.page].title}</h1>{o.sub && <p>{o.sub}</p>}</div>{o.beside}</header>
        {pages.length > 1 && <nav class="ad-tabs" aria-label="Sidor">{pages.map((x) => (
            <a key={x} class={x === o.page ? 'on' : ''} href={PAGES[x].hash} aria-current={x === o.page ? 'page' : undefined}>{PAGES[x].title}{o.counts?.[x] ? <i>{o.counts[x]}</i> : null}</a>
        ))}</nav>}
    </>;
}

/** One of a few to choose between, side by side. */
export const segment = <T extends string | number>(label: string, list: readonly (readonly [T, string])[], now: T, pick: (v: T) => void, kind = '') => (
    <div class={`ad-seg ${kind}`} role="group" aria-label={label}>{list.map(([v, text]) => <button key={String(v)} type="button" aria-pressed={String(v === now)} onClick={() => pick(v)}>{text}</button>)}</div>
);

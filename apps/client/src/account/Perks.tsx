// What an account gives (members.ts PERKS): the account panel and the title screen's sign-in tab.
import { component } from 'sigx';
import { PERKS } from './members.ts';

export const Perks = component<{ class?: string }>((ctx) => () => (
    <ul class={ctx.props.class ?? 'perks'}>
        {PERKS.map((p) => <li><span class="perk-icon" aria-hidden="true">{p.icon}</span><span><b>{p.what}</b> {p.more}</span></li>)}
    </ul>
));

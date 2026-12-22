// The line "Bo är inne nu" (zone B) when a friend one has chosen comes into town (watch.ts).
import { component } from 'sigx';
import { Banner } from '../hud/Banner.tsx';
import { openPanel } from '../hud/panels.ts';
import { closeLine, watch, watchTick } from './watch.ts';

export const FriendNotice = component((ctx) => {
    const timer = window.setInterval(() => watchTick(), 1000);
    ctx.onUnmounted(() => window.clearInterval(timer));
    return () => watch.line
        ? <Banner lead={watch.line} text="är inne nu" act="Vänner" onAct={() => { closeLine(); openPanel('friends'); }} onClose={closeLine} />
        : null;
});

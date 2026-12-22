// The swimmer's line under the banner: how to dive at first, the cold, too far out (state.ts).
import { component } from 'sigx';
import { swimUi } from './state.ts';
import '../glide/glide.css';

export const SwimHud = component(() => () => swimUi.line
    ? <div class="glide-line" role="status"><b>{swimUi.line}</b>{swimUi.small && <small>{swimUi.small}</small>}</div> : null);

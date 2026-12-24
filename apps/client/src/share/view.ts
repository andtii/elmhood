// "Dela vyn" in the menu: a link to where one stands and what one looks at. It says the place and the way alone: nothing of who
// shared it, nor anything else in the page's address.
import { say } from '../hud/say.ts';
import { me } from '../state.ts';
import { shareLink } from './link.ts';
import { writePos, type Pos } from './pos.ts';

export const viewLink = (site: string, at: Pos) => `${site}?pos=${writePos(at)}`;

export async function shareView() {
    const { x, z } = me.position;
    const said = await shareLink({ title: 'Elmhood', text: 'Se det jag ser i Elmhood', url: viewLink(location.origin + import.meta.env.BASE_URL, { x, z, yaw: me.yaw, pitch: me.pitch }) }, 'Länken är kopierad');
    if (said) say(said);
}

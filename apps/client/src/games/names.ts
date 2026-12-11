// What a player in a game is called: my own name, or the one the server sent for them.
import { hud } from '../state.ts';
import { remotes } from '../net/net.ts';
import { play } from './state.ts';

export const nameOf = (id: number) => (id === play.myId ? hud.name || 'du' : remotes.get(id)?.name ?? '…');

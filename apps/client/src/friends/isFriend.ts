// Whether a player is a friend (friends/store.ts), for what one only does with friends: they turn to
// our phone (selfie/), and following someone onto a train, a bus or across the map (follow/).
import { friends } from './store.ts';

export const isFriend = (pid: string) => pid !== '' && !!friends.list?.friends.some((f) => f.pid === pid);

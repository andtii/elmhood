// Inviting a friend into a game's lobby: any game (kurragömma, a game at a board, whatever comes
// next), because every game's lobby is the same `LobbyCard` (Lobby.tsx). Its first free place shows
// "+ Bjud in", disabled until something sets `inviteFriend.fn`; then a tap calls it with the game
// waiting there (`kind` says which game, `board` where, '' for kurragömma, `id` which one).
// The friends lane sets it; nothing in the games part needs to change for that.
import type { GameInfo } from '@elmhood/protocol';

export const inviteFriend: { fn: ((game: GameInfo) => void) | null } = { fn: null };

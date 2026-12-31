// The game server's errors, as a player reads them (pure, tested in serverText.test.ts). Most are
// Swedish already; these are the English ones (the server's own words, which its tests and the
// client match on), said in Swedish wherever an error becomes a note in the HUD.
export const SERVER_WORDS: Record<string, string> = {
    // calls and friends
    'not a friend': 'Ni är inte vänner.', 'not online': 'Hen är inte inne just nu.', 'the call is full': 'Samtalet är fullt.',
    'already ringing': 'Det ringer redan hos hen.', 'already in the call': 'Hen är redan med.', 'the ring has ended': 'Det har slutat ringa.',
    'the call has ended': 'Samtalet är slut.', 'too many rings': 'Vänta lite innan du ringer igen.', 'unknown call action': 'Det gick inte att ringa.',
    'calls need an account': 'Samtal kräver ett konto.', 'friends need an account': 'Vänner kräver ett konto.', 'not your friends': 'Det gick inte: vänlistan stämmer inte.',
    'too many notices': 'Vänta lite och försök igen.', 'unknown notice': 'Det gick inte att skicka.', 'cannot signal yourself': 'Det där är du själv.',
    'signaling too fast': 'Vänta lite och försök igen.', 'that is you': 'Det där är du själv.', 'already joined': 'Du är redan med.',
    // bicycles
    'every bicycle is out': 'Alla cyklar är ute.', 'no such bicycle': 'Cykeln finns inte.', 'somebody rides it': 'Någon annan cyklar på den.',
    'you ride no bicycle': 'Du cyklar inte.', 'you ride one already': 'Du cyklar redan.', 'you ride along with somebody': 'Du åker redan med någon.',
    // the arcade's machines for more than one
    'the machine is full': 'Maskinen är full.', 'too far from the machine': 'Gå närmare maskinen.', 'unknown machine': 'Maskinen finns inte.',
    'a machine has 1 to 4 seats': 'Maskinen har en till fyra platser.',
    // moving, things held, looks
    'teleporting too often': 'Ett hopp i sekunden: försök igen strax.', 'moved too far': 'Du flyttade för långt.', 'moved too fast': 'Du rörde dig för fort.',
    'too fast': 'För fort: vänta lite.', 'too far away': 'För långt bort.', 'no place yet': 'Du har ingen plats än: vänta lite.',
    'changing looks too often': 'Du byter kläder för ofta: vänta lite.', 'no such body': 'Saken finns inte längre.', 'not your body': 'Någon annan har den.',
    'bad body id': 'Saken finns inte.', 'owning too many bodies': 'Du håller i för mycket.', 'too many bodies in one message': 'För mycket på en gång.',
    'too many body messages': 'För mycket på en gång: vänta lite.', 'clients control players or vehicles': 'Det går inte att styra.',
    'bad numbers': 'Fel i det som skickades.',
    // joining
    'say hello first': 'Anslut först.', 'too many blocks': 'Vänta en stund innan du blockerar fler.', 'send your position first': 'Vänta tills du står i stan.', 'join token required': 'Logga in på nytt: ladda om sidan.',
    'bad signature': 'Logga in på nytt: ladda om sidan.', 'bad version': 'Ladda om sidan.', "that token is another player's": 'Logga in på nytt: ladda om sidan.',
    'put out by a moderator': 'En moderator har tagit ut dig ur spelet.', 'you joined from another window': 'Du spelar i ett annat fönster.',
};

/** A server error in Swedish: its own words when they are Swedish already (or unknown), else ours. */
export function serverText(message: string): string {
    if (SERVER_WORDS[message]) return SERVER_WORDS[message];
    // `protocol N required, got M: reload the page`
    if (/^protocol \d+ required/.test(message)) return 'Spelet har uppdaterats: ladda om sidan.';
    return message;
}

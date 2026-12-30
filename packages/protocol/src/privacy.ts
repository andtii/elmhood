// The privacy page (/integritet): what Elmhood keeps about a player, why and for how long. Answered
// by the Worker, with who is responsible from its secrets CONTROLLER_NAME and CONTROLLER_CONTACT
// (set-up-sign-in.sh): without them there is no page, and no signing in either.
// When the game starts keeping something new, it goes in here in the same pull request.

export type Controller = { name: string; contact: string };

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

/** `google`: players can sign in with Google. `day`: when this text last changed. */
export function privacyPage(by: Controller, google: boolean, day = '2026-12-27'): string {
    const contact = /^[^\s@<>"]+@[^\s@<>"]+$/.test(by.contact) ? `<a href="mailto:${esc(by.contact)}">${esc(by.contact)}</a>` : esc(by.contact);
    const row = (...cells: string[]) => `<tr>${cells.map((c) => `<td>${c}</td>`).join('')}</tr>`;
    return `<!DOCTYPE html>
<html lang="sv">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Integritet · Elmhood</title>
<style>
body { margin: 0; background: #F6EFE4; color: #2E3A5C; font: 17px/1.55 system-ui, sans-serif; }
main { max-width: 680px; margin: 0 auto; padding: 32px 20px 64px; }
h1 { margin: 0 0 4px; } h2 { margin: 32px 0 8px; font-size: 20px; } a { color: #8e2b20; }
.scroll { overflow-x: auto; } table { border-collapse: collapse; font-size: 15px; min-width: 520px; }
td, th { text-align: left; vertical-align: top; padding: 8px 12px 8px 0; border-top: 1px solid #2E3A5C33; }
small { opacity: 0.75; }
</style>
</head>
<body><main>
<p><a href="/">← Till Älmhult</a> · <a href="#english">English</a></p>
<h1>Integritet</h1>
<small>Senast ändrad ${esc(day)}</small>
<p>Elmhood är ett spel där du går omkring i Älmhult tillsammans med andra. Vi sparar så lite om dig som vi kan, visar ingen reklam, spårar dig inte och säljer ingenting.</p>
<p><b>Ansvarig för dina uppgifter:</b> ${esc(by.name)}, ${contact}.</p>

<h2>Vad vi sparar</h2>
<div class="scroll"><table>
<tr><th>Vad</th><th>Varför</th><th>Hur länge</th></tr>
${row('Ditt namn i spelet, din figur med djuret som följer den och ett slumpat spelar-id', 'Så att andra ser vem du är', 'Gäst: tills du inte varit här på 90 dagar. Konto: tills du tar bort det')}
${row('Din e-postadress, om du loggar in med den', 'För att skicka inloggningskoder. Andra spelare ser den aldrig, och vi skickar inget annat', 'Tills du tar bort den eller kontot')}
${row('Den publika nyckeln för varje passkey', 'För att känna igen din passkey. Fingeravtryck och ansikte lämnar aldrig din enhet', 'Tills du tar bort den eller kontot')}
${google ? row('Googles id för dig, om du loggar in med Google, och din adress om den är från Google', 'För att känna igen dig och så att du kan komma in även utan Google', 'Tills du tar bort dem eller kontot') : ''}
${row('När du loggat in på varje enhet och när den senast användes', 'För att hålla dig inloggad', 'Ett år efter att den senast användes, eller tills du loggar ut')}
${row('Adressen du bett om en kod till, även om det inte blev något konto', 'För att ingen ska kunna fylla någon annans brevlåda', 'Högst två dygn')}
${row('Om du blir avstängd: hur länge, varför och av vem', 'För att alla ska kunna vara här i fred', 'Tills din spelare tas bort. Tar du bort kontot medan du är avstängd sparas ett oläsligt avtryck av hur du loggade in tills avstängningen är slut')}
${row('Ett oläsligt avtryck av IP-adressen, om någon som är avstängd försöker komma in eller tar bort sin gäst', 'Så att man inte bara kommer tillbaka som en ny gäst', 'Högst ett dygn, eller medan avstängningen varar (högst en vecka) om en avstängd gäst tar bort sig själv')}
${row('Hur många nya gäster som kommit från ett oläsligt avtryck av en IP-adress under ett dygn', 'Så att ingen kan skapa tusentals gäster', 'Två dygn')}
${row('Bara för admins: vilka issues på utvecklingstavlan (Dev i adminportalen) som är tilldelade dig, av vem, när och om du har sett det', 'Så att du får veta det, i spelet och med ett mejl till din adress', 'Tills issuet tilldelas någon annan, eller du inte längre är admin eller tar bort kontot')}
${row('Vad moderatorerna gör: vem som stängdes av, bytte namn eller fick en lapp eller en tagg nertagen, och varför', 'För att kunna rätta fel och se att de sköter sig', 'Ett år')}
${row('Vilka du är vän med och sedan när, vänförfrågningar du skickat och fått, och vilka du blockerat eller tystat och när (bara för konton)', 'Så att du kan hitta och bjuda in dina vänner, och slippa dem du blockerat eller tystat. Bara du ser vilka du blockerat eller tystat; de får inte veta det. Spelets server får veta vilka du blockerat medan du är inne, så att ni inte når varandra, och glömmer det när du går', 'Vänner, blockeringar och tystningar: tills någon av er tar bort dem eller kontot. Förfrågningar och nej: högst 30 dagar')}
${row('Anmälningar: vem som anmälde vem, varför, vad den som anmälde skrev, när, och spelar-id för dem som var nära den som anmälde de fem minuterna innan (bara konton kan anmäla)', 'För att moderatorerna ska kunna se vad som hänt och hålla spelet tryggt. Den som anmäls får inte veta vem som anmälde', 'Ett år. Tar den som anmälde bort sitt konto tas spelar-id:t bort ur anmälan. En anmälan om dig sparas utan namn i upp till ett år även om du tar bort ditt konto')}
${row('Grupper du är med i (namnet, vilka som är med och vem som gjorde den) och det som skrivs i gruppens chatt, med vem som skrev och när', 'Så att gruppen kan läsa det som skrevs medan de var borta. Bara gruppens medlemmar ser det; inte heller moderatorer läser det', 'Varje grupp sparar sina senaste 200 rader, ingen äldre än 30 dagar. Lämnar du en grupp ser du inte längre dess chatt; det du skrivit finns kvar för de andra tills det blir för gammalt. Tar du bort kontot försvinner allt du skrivit. En grupp tas bort när den sista lämnar den')}
${row('En discgolfrunda du spelar: ditt spelar-id och namn, dina kast på varje hål och var din disc ligger', 'Så att rundan kan fortsätta om spelets server startas om', 'Medan rundan pågår. Den tas bort när rundan är slut eller när den nya servern fått den')}
${row('Dina prickar på Planeras i Idéverkstan: vilka önskningar, och när (bara för konton)', 'För att räkna hur många som vill ha något, en gång var. Andra ser bara antalet', 'Tills du tar bort pricken eller kontot, högst ett år')}
${row('Om du hittat till en undangömd plats i spelet, och när du först kom dit, med ditt spelar-id', 'För att räkna hur många som hittat dit, en gång var. Andra ser bara antalet', 'Tills din spelare tas bort. Då glöms vem du var, men du är fortfarande med i antalet')}
${row('Dina bästa poäng i Lokstallarnas spel, i bowling och i basket, med ditt spelar-id och namn', 'Så att topplistorna är desamma för alla. Andra ser namnet och poängen', 'Bara de tio bästa i varje spel, för veckan och för de senaste 90 dagarna, finns kvar, och inget äldre än 90 dagar. Tar du bort kontot försvinner du från listorna direkt')}
${row('Taggar du gör på graffitiväggen: vilka figurer, var på väggen och när, med ditt spelar-id (bara för konton)', 'Så att andra kan se dem, med ditt namn, och så att var och en gör en om dagen', 'En vecka. Tar du eller en moderator bort en tagg glöms figurerna direkt, men att du gjort en den dagen finns kvar veckan ut. Tar du bort kontot försvinner allt direkt')}
${row('Lappar du sätter upp på anslagstavlan, med ditt namn i spelet', 'Så att andra kan läsa dem. Lappen sparar namnet, inte vem du är', 'Tills du eller en moderator tar ner dem')}
</table></div>
<p>Grunden är att uppgifterna behövs för att du ska kunna spela och logga in (avtal), och för att skydda spelet mot missbruk (berättigat intresse).</p>
<p>Säkerhetskopior av databasen finns i 30 dagar. Det du tar bort försvinner därför helt först efter det.</p>

<h2>Vad vi inte sparar</h2>
<p>Var du går, vad du skriver i chatten och vad du säger. Vilka låtar du lyssnar på: spelet räknar bara hur många gånger varje låt har spelats i musikspelaren och på radion, utan att veta av vem. Röstsamtal går direkt mellan spelarna, krypterat, och spelas aldrig in av oss. För det behöver din och den andra spelarens webbläsare känna till varandras IP-adresser, om samtalet inte går via vår relä hos Cloudflare.</p>

<h2>Kakor</h2>
<p>En kaka, <code>eh_s</code>, håller reda på vem du är.${google ? ' När du loggar in med Google finns en till, <code>eh_g</code>, i högst tio minuter.' : ''} De behövs för att spelet ska fungera, så vi frågar inte om lov. Spelet minns också dina inställningar i webbläsaren, hur långt du har kommit i Liatorp Adventures, hur många kronor du har, vilka svampar du har hittat i dag och vilka vänner du vill veta när de kommer in. Det stannar där och skickas inte till oss, utom din nivå, som de andra i äventyret ser.</p>

<h2>Vilka som hjälper oss</h2>
<p>Cloudflare driver servrarna, databasen (som ligger i EU) och mailen.${google ? ' Google vet om att du loggar in här, om du väljer att logga in med Google.' : ''} Röstsamtal använder Cloudflares och Googles STUN-servrar, som ser din IP-adress. Samtal med vänner och rösten i ett spel går direkt mellan er, som rösten bland dem som står nära: servern vet bara vilka som är med medan det pågår, och sparar ingenting om det. Bolagen är amerikanska och kan behandla uppgifter i USA, enligt EU–USA-ramverket för dataskydd.</p>
<p>Slår du på flygradion hämtar din webbläsare ljudet direkt från flygradiolive.se, som då ser din IP-adress.</p>

<h2>Ålder</h2>
<p>Du behöver ha fyllt 13 år för att skapa ett konto.</p>

<h2>Dina rättigheter</h2>
<p>Under <b>Konto</b> i spelets meny kan du ladda ner allt vi har om dig, ta bort sätt att logga in och ta bort hela kontot. Du kan också höra av dig till oss för att få något rättat, eller för att invända. Är du inte nöjd kan du klaga hos <a href="https://www.imy.se/">Integritetsskyddsmyndigheten</a>.</p>

<h2 id="english" lang="en">In English</h2>
<div lang="en">
<p>Elmhood keeps as little about you as it can: your name in the game, your figure with the animal that follows it and a random player id; if you make an account, your email address, the public keys of your passkeys${google ? ', Google’s id for you' : ''} and when you signed in; the dots you put on planned wishes; whether you have found a hidden place in the game and when you first did (others see only how many have); the notes you put on the notice board; the tags you make on the graffiti wall (which stencils, when and where, for a week); and your best scores in the arcade's games, bowling and basketball, with your name, for the top lists (the ten best per game, for the week and for at most 90 days). If a moderator bans you, it keeps for how long and why; a scrambled form of your IP address if you then try to come in, for a day (while the ban lasts, a week at most, if a banned guest deletes itself); how many new guests came from a scrambled form of an IP address in a day, for two days; and what moderators do, for a year. For admins, which issues on the develop board are assigned to them, until that changes. If you delete an account while it is banned, a scrambled form of how you signed in is kept until the ban ends. Guests are deleted after 90 days away, accounts when you delete them, and backups after 30 days. We don’t store where you walk, what you write in the chat or what you say, nor which songs you listen to: the game only counts how many times each song has been played, not by whom. Voice calls go straight between players, whose browsers then know each other’s IP addresses. There are no ads and no trackers, and only the cookies the game needs.</p>
<p>The database is in the EU, run by Cloudflare. You have to be 13 to make an account. Download or delete everything under <b>Konto</b> in the game’s menu. Responsible: ${esc(by.name)}, ${contact}. You can complain to the Swedish authority <a href="https://www.imy.se/en/">IMY</a>.</p>
</div>
</main></body>
</html>
`;
}

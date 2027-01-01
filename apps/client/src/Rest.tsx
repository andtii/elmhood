// What of the game comes once the player stands in town (start/later.tsx): the games, the panels, the boats and birds and shops. Not in what is fetched before (tools/scripts/startSize.ts),
// so whatever is added goes here, not in Game.tsx, unless one can't stand without it, or somebody may be standing on it as the page opens. Each has its place in Game.tsx, `<Late of="…" />`.
import { component } from 'sigx';
import { useFrame } from '@sigx/three';
import { whenStanding } from './start/standing.ts';
export { Entrances } from './games/Entrances.tsx';
export { Friends, FriendInvite } from './friends/Friends.tsx';
export { Report } from './safety/PlayerActions.tsx';
export { Search } from './search/Search.tsx';
export { AccountPanel } from './account/Account.tsx';
export { Precipitation } from './sky/Precipitation.tsx';
export { FriendNotice } from './friends/FriendNotice.tsx';
export { TaskNotice } from './tasks/TaskNotice.tsx';
export { GraffitiWall } from './graffiti/Wall.tsx';
export { Konsert } from './konsert/Konsert.tsx';
export { KonsertHud } from './konsert/KonsertHud.tsx';
export { GraffitiPanel, GraffitiPrompt } from './graffiti/GraffitiHud.tsx';
export { FiskeHud, FiskePrompt } from './fiske/FiskeHud.tsx';
export { Fiske } from './fiske/Fiske.tsx';
export { DogBath } from './swim/DogBath.tsx';
export { Grill } from './grill/Grill.tsx';
export { GrillPrompt } from './grill/GrillPrompt.tsx';
export { GymHud, GymPrompt } from './gym/GymHud.tsx';
export { Trucks } from './monster/Trucks.tsx';
export { Track } from './monster/Track.tsx';
export { BoardPicker, BoardPrompt, TrickBanner } from './skateboard/BoardHud.tsx';
export { Trains } from './trains/Trains.tsx';
export { Planes } from './planes/Planes.tsx';
export { Iss } from './sky/Iss.tsx';
export { TrainBoard } from './trains/TrainBoard.tsx';
import { WetLamps } from './vehicles/WetLamps.tsx';
import { Buses } from './buses/Buses.tsx';
import { RefuseTruck } from './refuse/RefuseTruck.tsx';
import { BusStops } from './buses/BusStops.tsx';
export { BusBoard } from './buses/BusBoard.tsx';
import { PlaceTag } from './places/PlaceTag.tsx';
import { Shops } from './places/Shops.tsx';
import { Routine } from './places/Routine.tsx';
import { PlatformSign } from './trains/PlatformSign.tsx';
import { PlatformClocks } from './trains/PlatformClocks.tsx';
import { Signals } from './trains/Signals.tsx';
export { Commuters } from './commuters/Commuters.tsx';
export { Heroes } from './heroes/Heroes.tsx';
export { Breath } from './world/Breath.tsx';
export { Contacts } from './world/Contacts.tsx';
export { Townsfolk } from './townsfolk/Townsfolk.tsx';
export { Snowmen } from './snowmen/Snowmen.tsx';
import { Deer } from './wildlife/Deer.tsx';
import { Boars } from './wildlife/Boars.tsx';
import { Rabbits } from './wildlife/Rabbits.tsx';
import { Moose } from './wildlife/Moose.tsx';
import { Cows, Horses, Sheep } from './wildlife/Grazers.tsx';
import { Squirrels } from './wildlife/Squirrels.tsx';
import { Waterfowl } from './wildlife/Waterfowl.tsx';
export { Pets } from './pets/Pets.tsx';
import { Cats } from './wildlife/Cats.tsx';
import { Children } from './playing/Children.tsx';
import { Gardeners } from './townsfolk/Gardeners.tsx';
import { Birds } from './wildlife/Birds.tsx';
export { Lekar } from './games/Lekar.tsx';
export { GameBar } from './games/GameBar.tsx';
export { LeaveAsk } from './games/Leave.tsx';
export { Bikes } from './bikes/Bikes.tsx';
export { BikePrompt } from './bikes/BikePrompt.tsx';
export { VehiclePrompt } from './vehicles/VehiclePrompt.tsx';
export { SeatPrompt } from './seats/SeatPrompt.tsx';
export { NextStop } from './rideview/NextStop.tsx';
export { HallSeats } from './seats/HallSeats.tsx';
import { Toys } from './swings/Toys.tsx';
import { Swings } from './swings/Swings.tsx';
export { RidePrompt } from './trains/RidePrompt.tsx';
export { BusBodies } from './buses/BusBodies.tsx';
export { GlideHud } from './glide/GlideHud.tsx';
export { LinbanaHud } from './paradis/LinbanaHud.tsx';
export { PortalHud } from './paradis/PortalHud.tsx';
export { StrandHud } from './strand/StrandHud.tsx';
export { FlygHud } from './flyg/PortalHud.tsx';
export { BmxHud } from './bmx/PortalHud.tsx';
export { GlideSite } from './glide/Site.tsx';
export { Taxas } from './taxas/Taxas.tsx';
export { Minigolf } from './minigolf/Minigolf.tsx';
export { MinigolfHud } from './minigolf/MinigolfHud.tsx';
export { Court } from './court/Court.tsx';
export { CourtHud } from './court/CourtHud.tsx';
export { Pingis } from './pingis/Pingis.tsx';
export { PingisHud } from './pingis/PingisHud.tsx';
export { Hall } from './badminton/Hall.tsx';
export { BadHud } from './badminton/BadHud.tsx';
export { Match } from './basketmatch/Match.tsx';
export { LiveHud } from './basketmatch/LiveHud.tsx';
export { Pool } from './pool/Pool.tsx';
export { PoolHud } from './pool/PoolHud.tsx';
export { Shuffle } from './shuffle/Shuffle.tsx';
export { ShuffleHud } from './shuffle/ShuffleHud.tsx';
export { Basket } from './basket/Basket.tsx';
export { BasketHud } from './basket/BasketHud.tsx';
export { Bowling } from './bowling/Bowling.tsx';
export { BowlingHud } from './bowling/BowlingHud.tsx';
export { Boule } from './boule/Boule.tsx';
export { BouleHud } from './boule/BouleHud.tsx';
export { Arcade } from './arcade/Arcade.tsx';
export { ArcadeHud } from './arcade/ArcadeHud.tsx';
export { Chat } from './chat/Chat.tsx';
export { EmoteWheel } from './emotes/EmoteWheel.tsx';
export { MoverBodies } from './physics/MoverBodies.tsx';
import { ParkedCars } from './parking/ParkedCars.tsx';
export { ParkedColliders } from './parking/ParkedColliders.tsx';
import { Cars } from './traffic/Cars.tsx';
import { carsMade, someCarModels } from './traffic/models.ts';
import { startTraffic } from './traffic/store.ts';
import { slotTime } from './world/slots.ts';
import { timed } from './meter/timing.ts';
export { TaxiBodies } from './taxi/TaxiBodies.tsx';
export { RefuseBody } from './refuse/RefuseBody.tsx';
import { Trips } from './taxi/Trips.tsx';
export { TaxiFriends, TaxiLine, TaxiOffer, TaxiPrompt } from './taxi/TaxiHud.tsx';
export { CarColliders } from './traffic/CarColliders.tsx';
export { CrossingColliders } from './crossings/CrossingColliders.tsx';
import { Crossings } from './crossings/Crossings.tsx';
export { Voice } from './voice/Voice.tsx';
import { Ambience } from './ambience/Ambience.tsx';
import { FolkSounds } from './folksound/FolkSounds.tsx';
export { VoicePanel } from './voice/VoicePanel.tsx';
export { AdventureHud, AdventurePanel } from './adventure/AdventureHud.tsx';
export { Say } from './hud/Say.tsx';
export { SvampForest } from './svamp/Forest.tsx';
export { AdventureWorld } from './adventure/World.tsx';
export { Snags } from './adventure/Snags.tsx';
export { TownMap } from './map/Map.tsx';
export { AfterGame, Hub } from './games/Hub.tsx';
export { GameLobby } from './games/GameLobby.tsx';
export { Elljus } from './elljus/Elljus.tsx';
export { Mtb } from './mtb/Mtb.tsx';
export { Courses } from './discgolf/course/Courses.tsx';
export { Linbana } from './paradis/Linbana.tsx';
export { SelfieCamera, SelfieHud } from './selfie/Selfie.tsx';
export { Boat } from './boat/Boat.tsx';
export { Balloon } from './balloon/Balloon.tsx';
export { Field } from './airplane/Field.tsx';
export { Airplane } from './airplane/Airplane.tsx';
export { SwimHud } from './swim/SwimHud.tsx';
export { MoosePark } from './wildlife/MoosePark.tsx';
export { TameHud } from './wildlife/TameHud.tsx';
export { Trampolines } from './trampoline/Trampolines.tsx';
export { KitBushes } from './world/nature/KitBushes.tsx';
export { TrampolineHud } from './trampoline/TrampolineHud.tsx';
export { WaterskiHud } from './waterski/WaterskiHud.tsx';
export { Waterski } from './waterski/Waterski.tsx';
export { Power } from './power/Power.tsx';
export { Portal } from './paradis/Portal.tsx';
export { Strand } from './strand/Strand.tsx';
export { FlygPortal } from './flyg/Portal.tsx';
export { BmxPortal } from './bmx/Portal.tsx';
export { DiscGolf } from './discgolf/DiscGolf.tsx';
export { HallHud } from './hall/HallHud.tsx';
export { Screens } from './hall/Screens.tsx';
export { ScreenHud } from './hall/ScreenHud.tsx';
export { History } from './hall/History.tsx';
export { HistoryView } from './hall/HistoryView.tsx';
export { Billboard } from './events/Billboard.tsx';
import { Halsning } from './halsning/Halsning.tsx';
export { Follow } from './follow/Follow.tsx';
export { EventsView } from './events/EventsView.tsx';
export { Menu } from './hud/Menu.tsx';
export { Help } from './hud/Help.tsx';
export { Radio, RadioPanel, NowPlaying } from './radio/Radio.tsx';
export { Music, MusicPanel, MusicNow } from './music/Music.tsx';
export { CalmWatch, Hints, PhotoExit } from './hud/Calm.tsx';
export { Meter, MeterProbe } from './meter/Meter.tsx';
import './discgolf/lobby.tsx';
import './games/hideLobby.tsx';
import './minigolf/lobby.tsx';
import './court/lobby.tsx';
import './court/hockeyLobby.tsx';
import './badminton/lobby.tsx';
import './basketmatch/lobby.tsx';
import './pingis/lobby.tsx';
import './pool/lobby.tsx';
import './shuffle/lobby.tsx';
import './basket/lobby.tsx';
import './bowling/lobby.tsx';
import './boule/lobby.tsx';
// (the last styles of all, once more: this file's come after Game.tsx's, and where a feature's rule and hud.css's weigh the same hud.css's holds)
import './hud/hud.css?last';

/** What comes last of all, in the order they run each frame (the parked cars
 *  before the traffic, which adds the cars that drive). Each comes by itself: some take long to make. */
const LATER = [
    () => <ParkedCars key="ParkedCars" />,
    () => <Cars key="Cars" />,
    () => <Trips key="Trips" />,
    () => <Buses key="Buses" />,
    () => <WetLamps key="WetLamps" />,
    () => <BusStops key="BusStops" />,
    () => <RefuseTruck key="RefuseTruck" />,
    () => <Crossings key="Crossings" />,
    () => <PlatformSign key="PlatformSign" />,
    () => <PlatformClocks key="PlatformClocks" />,
    () => <Signals key="Signals" />,
    () => <Shops key="Shops" />,
    () => <Routine key="Routine" />,
    () => <PlaceTag key="PlaceTag" />,
    () => <Swings key="Swings" />,
    () => <Toys key="Toys" />,
    () => <Deer key="Deer" />,
    () => <Boars key="Boars" />,
    () => <Rabbits key="Rabbits" />,
    () => <Moose key="Moose" />,
    () => <Cows key="Cows" />,
    () => <Horses key="Horses" />,
    () => <Sheep key="Sheep" />,
    () => <Squirrels key="Squirrels" />,
    () => <Waterfowl key="Waterfowl" />,
    () => <Cats key="Cats" />,
    () => <Gardeners key="Gardeners" />,
    () => <Children key="Children" />,
    () => <Birds key="Birds" />,
    () => <Ambience key="Ambience" />,
    () => <FolkSounds key="FolkSounds" />,
    () => <Halsning key="Halsning" />,
];
export const Later = component((ctx) => {
    const s = ctx.signal({ n: 0 });
    // (the first steps come before them, and they apart: a slow phone has the ground round the player to make too)
    let next = Infinity;
    // (the cars' roads are on their way meanwhile, so the street isn't empty for long)
    whenStanding(() => { next = performance.now() + 1500; startTraffic(); });
    useFrame((_, dt) => {
        // (the cars' models first, a little in each frame: the first of them asks for every car's)
        if (next === Infinity || !(carsMade() || timed('trafik', () => someCarModels(slotTime(dt * 1000, ''))))) return;
        const now = performance.now();
        if (now >= next && s.n < LATER.length) { s.n++; next = now + 100; }
    });
    return () => <>{LATER.slice(0, s.n).map((make) => make())}</>;
});

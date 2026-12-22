// Street facts OSM does not have yet, measured on Street View (looked at only, never downloaded or
// traced; AGENTS.md section 5). Keyed by OSM way id, or by the edge's (`w552103039:2`) for one stretch of it, between two
// junctions. Each entry says where it was seen.
// Better still: add the tags to OSM itself; then the entry here can go.
import type { Tags } from './osm.ts';

export type StreetFix = { tags: Tags; seen: string };

/** Crossings on foot over the railway with a cross on each side and gates to walk round, and no lights (those with lights are
 *  in town/crossings.json): the middle of the track there, along the path (a unit vector), and how far out along it the gates
 *  and the crosses stand (m; a guess). */
export const RAIL_WALKS: { way: string; at: [number, number]; dir: [number, number]; gate: number; cross: number }[] = [
    { way: 'w70013845', at: [106.4, 934.3], dir: [0.985, -0.175], gate: 2.9, cross: 3.2 },
];

export const STREET_FIXES: Record<string, StreetFix> = {
    // Södra Torggatan along Stortorget (Harabas, Klippcenter, S:a Torggatan 4): a marked bay of
    // parallel-parked cars along each kerb (~2.3 m) and between them room for two cars to pass
    // (~5.5 m): about 10 m kerb to kerb.
    w70011382: { tags: { width: '10', 'parking:both': 'lane', 'parking:both:orientation': 'parallel' }, seen: 'Street View, S:a Torggatan by the kiosks looking west, and 4 S:a Torggatan looking east, May 2026' },
    // Stationsplan past Sydresor and the station: one-way, but a full-width carriageway (two cars
    // side by side), about 5.5 m kerb to kerb.
    w69879254: { tags: { width: '5.5' }, seen: 'Street View, Stationsplan by Sydresor looking south, May 2026' },
    // Norra Parkgatan along the park: one-way, with a row of parallel-parked cars along the
    // right-hand kerb (the houses' side).
    // The cycle tunnel under Hallandsvägen by its second roundabout, and the paths to it: two bicycles wide.
    w1409396037: { tags: { width: '3.5' }, seen: 'Street View, Tulpanvägen by Bäckgatan looking at the tunnel, May 2026, and the aerial view' },
    w70186141: { tags: { width: '3' }, seen: 'Street View, Bäckgatan looking south, June 2026, and the aerial view' },
    w70186143: { tags: { width: '3' }, seen: 'Street View, Tulpanvägen by Bäckgatan, May 2026, and the aerial view' },
    w70186140: { tags: { width: '3' }, seen: 'Street View, Bäckgatan looking south, June 2026, and the aerial view' },
    w69879260: { tags: { 'parking:right': 'lane', 'parking:right:orientation': 'parallel' }, seen: 'Street View, 5 Norra Parkgatan looking north-west, May 2026' },
    // Garage courts, open at both ends: asphalt from door to door between two rows of garages. No street: no kerb, no pavement,
    // nobody drives through.
    w1086056116: { tags: { highway: 'service', width: '6.5' }, seen: 'Street View, May 2026: asphalt 6 to 7 m wide' },
    w1086056156: { tags: { highway: 'service', width: '6.5' }, seen: 'Street View, May 2026: asphalt 6 to 7 m wide' },
    w1086057280: { tags: { highway: 'service', width: '6.5' }, seen: 'Street View, May 2026: asphalt 6 to 7 m wide' },
    // Almgårdsvägen between the garages' back and the gable of the house across: a lane for one car. The map has the walls
    // 2.4 m apart; they stand 4 to 5 m from each other.
    'w552103039:2': { tags: { highway: 'service', width: '3' }, seen: 'Street View, Almgårdsvägen, May 2026' },
    w343282677: { tags: { surface: 'asphalt' }, seen: 'Street View, IKEAgatan, the drive south of the bridge, May 2026 (the map says wood)' },
    w70376121: { tags: { surface: 'asphalt' }, seen: 'Street View, Sparvgatan, May 2026 (the map says unpaved)' },
    // Gölshult: OSM has a street in a tunnel under the Olofström branch. It is a crossing on the level, with the railway's
    // cross and a gate one walks round (gångfålla), so on foot only: that no car drives over follows from the gate.
    w70013845: { tags: { highway: 'footway', tunnel: 'no', layer: '0' }, seen: "Trafikverket's open data (RailCrossing 12332, Gölshultsvägen: Kryssmärke, Gångfålla) and Lantmäteriet's ground every 2 m, level across the track, read December 2026" },
};

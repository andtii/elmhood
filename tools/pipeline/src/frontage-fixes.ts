// Front gardens OSM does not map: buildings whose ground towards the street is lawn or hedge, not
// paving, as seen on Street View (looked at only, never downloaded or traced; AGENTS.md section 5).
// Keyed by OSM building id; each entry says where it was seen. Everything else in town is paved up
// to the door (frontage.ts), which is what the centre's streets look like.
export const FRONT_GARDENS: Record<string, string> = {
    w555555394: 'Handverksgatan 20: hedge and lawn along the street. Street View, 20 Hantverksgatan, May 2026',
    w1409450840: 'Handverksgatan 23: lawn strip and hedges below the balconies. Street View, 23 Hantverksgatan, May 2026',
    w1409450838: 'Handverksgatan 21: hedges and lawn along the street. Street View, 21 Hantverksgatan looking north, May 2026',
    w378370251: 'Handverksgatan 19, Kvarngatan side: lawn behind a hedge. Street View, 4 Kvarngatan, May 2026',
    w554354772: 'Röde Stugan, 9 Knutsgatan: lawn and bushes either side of the path to the door. Street View, 9 Knutsgatan, May 2026',
};

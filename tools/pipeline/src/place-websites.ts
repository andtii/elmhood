// Websites of places OSM has none for, by OSM id: the place's own site (or, for a chain, the chain's),
// never a directory or a social-media page. Used only where OSM has no website tag; null instead drops
// the one OSM has (when it is wrong). The shop windows show a preview of the site (its share picture).
// Looked up 2026-12: the local ones from Visit Småland / Sweden Herald listings, which name the site.
export const WEBSITES: Record<string, string | null> = {
  // local
  n6237155428: 'https://formhult.com/',               // Formhult
  w552162735: 'https://lecedre.se/',                  // Le Cèdre
  n13098506394: 'https://linneabasilika.se/',         // Linnea & Basilika
  n838091762: 'https://firstcamp.se/',                // Sjöstugans Restaurang (First Camp Sjöstugan)
  w363798977: 'https://firstcamp.se/',                // Sjöstugans Hotel
  w363799969: 'https://firstcamp.se/',                // Sjöstugans Camping & Vandrarhem
  n1325300711: 'https://firstcamp.se/',               // Sjöstugans Vandrarhem
  w297076488: 'https://firstcamp.se/',                // First Camp Sjöstugan Älmhult
  // chains
  n6237155427: 'https://www.lindex.com/',             // Lindex
  n12823528011: 'https://www.synsam.se/',             // Synsam
  n13064896809: 'https://www.synoptik.se/',           // Synoptik
  n837849754: 'https://www.systembolaget.se/',        // Systembolaget
  n837845754: 'https://www.coop.se/',                 // Coop Älmhult
  n4230920024: 'https://www.willys.se/',              // Willy:s
  w1238810756: 'https://www.lidl.se/',                // Lidl
  w260678282: 'https://www.ica.se/',                  // Maxi ICA Stormarknad Älmhult
  n12823528010: 'https://www.elgiganten.se/',         // Elgiganten PhoneHouse
  n14193385001: 'https://www.elgiganten.se/',         // Elgiganten
  w1429925653: 'https://www.byggmax.se/',             // Byggmax
  w1413571652: 'https://www.mcdonalds.com/se/sv-se.html', // McDonald's
  w508261737: 'https://www.sibylla.se/',              // Sibylla
  n4367485989: 'https://www.handelsbanken.se/',       // Handelsbanken Älmhult
  n6236921623: 'https://www.swedbank.se/',            // Swedbank
  n12919146860: 'https://www.kronansapotek.se/',      // Kronans Apotek
  n12823528006: 'https://www.jeansbolaget.se/',       // Jeansbolaget
  n12823528009: 'https://www.interflora.se/',         // Interflora
  n5448500047: 'https://www.jemfix.se/',              // Jem & Fix
  n13049795401: 'https://www.optimera.se/',           // Optimera
  n12950518137: 'https://www.st1.se/',                // St1
  n12950538334: 'https://www.qstar.se/',              // Qstar Älmhult
  n2841538850: 'https://www.besikta.se/',             // Besikta Bilprovning
  n837851223: 'https://www.hertz.se/',                // Hertz biluthyrning
  w552162708: 'https://www.kry.se/',                  // Vårdcentralen Kry Älmhult
  w260544413: 'https://www.ikea.com/se/sv/',          // IKEA Älmhult
  n4356572090: 'https://www.ikea.com/se/sv/',         // IKEA Restaurant
  n5990491287: 'https://www.ikea.com/se/sv/',         // IKEA Restaurant
  n4311244493: 'https://ikeamuseum.com/',             // IKEA Museum
  n4358230173: 'https://ikeamuseum.com/',             // IKEA Museum Restaurant
  n731622026: 'https://www.ikeahotell.se/',           // IKEA Hotell
};

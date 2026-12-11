# Recon: data sources for a free, public browser game

Verdicts for OPENWORLD (a free, public, ad-free browser game that may later be commercial) on every God's Eye View
(GEV) data source that a minigame in the [plan's section 3 catalog](../../docs/research/openworld-plan-2026-12-10.md)
would use. Sources: GEV's [DATA_SOURCES.md](../../DATA_SOURCES.md) and [LICENSE](../../LICENSE), read 2026-12-11.

- **go**: the terms allow it for this use; build on it when its minigame is built.
- **no-go**: the terms or the anti-cheat design rule it out.
- **later**: usable, but its minigame is not in Goal 1 or a condition (key, quota, review) is open.

Goal 1 uses only: Panoramax (clue pool), Natural Earth (country list and guess map). Everything else is a verdict for
later goals. Anti-cheat rule: imagery is re-hosted under an opaque key with its metadata removed, so a source whose
terms forbid caching or re-hosting is out for Classic.

## Verdicts

| Source | Minigames | Verdict | Terms | Reason |
|---|---|---|---|---|
| Panoramax (`api.panoramax.xyz`, federated instances) | Classic, Country Rush, Night-Vision Classic | go | [CC BY-SA 4.0 / Licence Ouverte 2.0, per picture](https://docs.panoramax.fr/) | Open licence, no key, the API lists each picture's licence; re-hosting is allowed with attribution and the licence kept on every clue. |
| Mapillary (Graph API, tiles) | Classic, Country Rush | go | [Mapillary terms, imagery CC BY-SA 4.0](https://www.mapillary.com/terms) | Imagery may be re-hosted with attribution, but the API needs a client token and the images carry creator names; Goal 1 stays on Panoramax, Mapillary joins when a token exists (OW-D5). |
| Google Street View (Maps JavaScript API, Maps Embed API) | Classic, Country Rush | no-go | [Google Maps Platform terms](https://cloud.google.com/maps-platform/terms) | The terms forbid caching, storing or re-hosting its content, and the viewer exposes the panorama id and position, so it breaks the answers-stay-on-the-server rule; every panorama load is also billed. |
| KartaView (`api.kartaview.org`) | Classic, Country Rush | later | [KartaView terms, CC BY-SA 4.0](https://kartaview.org/terms) | Open licence and no token, but coverage is thin and uneven; a possible second pool once Panoramax and Mapillary are in. |
| Radio Browser | Radio Roulette | go | [Radio Browser (PDDL 1.0 directory)](https://www.radio-browser.info/) | The station directory is public domain; the game only links the broadcaster's stream and stores no audio, so each broadcaster's own terms stay with the broadcaster. |
| OpenSky Network | Flight Spotter, Higher/Lower Planet | no-go | [OpenSky terms of use](https://opensky-network.org/about/terms-of-use) | Non-commercial research and education licence; operational use in a live product can need a written agreement, so it cannot back a public game. |
| adsb.lol | Flight Spotter, Higher/Lower Planet | go | [adsb.lol API terms (ODbL 1.0)](https://github.com/adsblol/api) | Open ODbL data with a keyless point API; snapshot it into the clue pool with attribution and keep the extract share-alike. |
| CelesTrak | Sat Snipe | go | [CelesTrak](https://celestrak.org/webmaster.php) | US-government-origin element sets, no licence, citation requested; propagating them with satellite.js (MIT) needs no other data. |
| Esri World Imagery | Zoom Out | later | [Esri Master Agreement](https://www.esri.com/en-us/legal/terms/full-master-agreement) | Allowed in public apps with attribution, but Esri governs and may change access, and tiles must not be bulk-cached; prefer Sentinel-2 and review the terms before launch. |
| Element 84 Earth Search (Sentinel-2 L2A) | Zoom Out | go | [Sentinel data legal notice](https://sentinels.copernicus.eu/documents/247904/690755/Sentinel_Data_Legal_Notice) | Free with attribution, keyless, open COGs on AWS; frames can be cut into the clue pool. |
| NASA GIBS | Zoom Out | go | [NASA data and imagery use](https://www.earthdata.nasa.gov/engage/open-data-services-software-policies) | US public domain, keyless; keep to catalogue-sized queries, no bulk crawling. |
| AISStream | Ship in the Fog | later | [AISStream.io](https://aisstream.io/documentation) | Free beta with an API key and no formal terms of service; wait for stated terms before a public game depends on it. |
| NASA FIRMS | Fire Watch | go | [FIRMS data use](https://firms.modaps.eosdis.nasa.gov/active_fire/) | CC0 / US public domain with citation; needs a free MAP_KEY that stays on the server. |
| NOAA GFS | Storm Chaser | later | [NOAA Open Data Dissemination](https://registry.opendata.aws/noaa-gfs-bdp-pds/) | US public domain and keyless, but the Storm Chaser minigame is rated "later" in the catalog. |
| NOAA nowCOAST | Storm Chaser | later | [NWS public-data terms](https://www.weather.gov/disclaimer) | US-government radar and satellite imagery with no endorsement implied; same "later" slot as GFS. |
| Launch Library 2 | Launch Pad | later | [The Space Devs terms](https://github.com/TheSpaceDevs/Tutorials/blob/main/faqs/faq_TSD.md#terms-of-use) | Data may be reused, but 15 unauthenticated calls per hour means a token and a cached pool; the minigame is "later". |
| OpenFreeMap / OpenMapTiles | guess-map basemap (later) | go | [OpenStreetMap ODbL 1.0 and OpenFreeMap](https://openfreemap.org/) | Free vector tiles with OSM attribution; Goal 1 draws the guess map from Natural Earth outlines, so tiles are a later nicety. |
| Natural Earth (countries) | Country Rush, guess map, ingest country lookup | go | [Natural Earth terms of use](https://www.naturalearthdata.com/about/terms-of-use/) | Public domain; Goal 1 fetches the upstream 110m admin-0 file itself and does not copy GEV's bundled folder. |
| WorldGuessr source code | none: study only | no-go (study only) | [PolyForm Noncommercial 1.0.0](https://github.com/codergautam/worldguessr/blob/master/LICENSE.md) | Its source licence is noncommercial with a required notice, so read it for the game loop and never copy code, text or assets into OPENWORLD. |

## Left out on purpose

| Source | Why |
|---|---|
| CCTV and ALPR layers (Austin, TxDOT, FL511, WSDOT, NSW and the rest) | Privacy and abuse risk: camera frames can show people and licence plates; no identifiable-people content in a party game. |
| Google News RSS, Liveuamap, iNaturalist observations (default CC BY-NC) | Personal or non-commercial terms. |
| Cesium ion, Google Photorealistic 3D Tiles | Personal-use or billed terms, and Cesium is out of scope for Goal 1. |

## Never ship in the game (GEV bundled datasets)

These live in the GEV tree outside `game/` and must never be copied into `game/`; a test in `game/tests` checks it.

- **TeleGeography Submarine Cable Map**, `src/data/local_data/telegeography_submarine_cables/`: CC BY-NC-SA 3.0, NonCommercial plus ShareAlike (named in GEV's LICENSE).
- **Bhote Koshi event imagery and flood path**, `public/events/bhote-koshi-2026/` and `src/data/bhoteKoshiFloodPath.json`: Vantor / GeoPera, CC BY-NC 4.0 (named in GEV's LICENSE); witness posts keep their owners' terms.
- Share-alike data that is not non-commercial but is not needed: Datacenters, Dams, Military area names and the Ukraine outline (ODbL 1.0), and the Québec and world camera catalogs (CCTV).

Everything else under `src/data/local_data/` is public domain or attribution-only, and none of it is needed in Goal 1.

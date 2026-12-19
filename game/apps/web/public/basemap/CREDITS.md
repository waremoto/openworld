# Basemap pictures

Both pictures are NASA imagery (US public domain), fetched from NASA GIBS as one 2048 x 1024 equirectangular image each
and served from the game's own origin, so the globe makes no request to NASA at play time and needs no key.

| File | Layer | Source |
|---|---|---|
| `blue-marble.jpg` | `BlueMarble_NextGeneration` | NASA Earth Observatory, Blue Marble Next Generation, via NASA GIBS |
| `black-marble.jpg` | `VIIRS_Black_Marble` | NASA Earth Observatory, Black Marble (VIIRS day/night band), via NASA GIBS |

Fetched with `https://gibs.earthdata.nasa.gov/wms/epsg4326/best/wms.cgi?SERVICE=WMS&REQUEST=GetMap&VERSION=1.1.1&LAYERS=<layer>&STYLES=&SRS=EPSG:4326&BBOX=-180,-90,180,90&WIDTH=2048&HEIGHT=1024&FORMAT=image/jpeg`.

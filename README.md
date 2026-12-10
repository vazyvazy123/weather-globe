# Weather Globe

**Live: [josephsalhi.com/globe](https://josephsalhi.com/globe/)** (the rest of [josephsalhi.com](https://josephsalhi.com/) is my portfolio, built from `index.html` and `src/site/`)

![Weather Globe: live satellite clouds, day and night, city temperatures and the ISS](docs/screenshot.png)

A spinnable 3D globe of the weather right now: the real day and night, clouds decoded from live geostationary
satellite infrared, sharp land and cloud detail as you zoom in, the wind near the ground as drifting trails, current
temperatures for ~230 world cities, the International Space Station flying over it live, the past week's earthquakes,
a search for any place on
Earth, and a world music player: the songs people in each place know by heart, on a spinning cassette — with a song of
the day picked by the ISS.

It runs entirely in your browser. There is no server, no proxy and no API key: the page fetches public imagery and
weather data directly from the providers listed below.


## Why it is interesting

- **Hand-written WebGL2, no 3D library.** The whole globe is one fragment shader over one full-screen triangle: it
  ray-casts the sphere per pixel (orthographic), samples NASA's Blue Marble, cuts crisp coastlines from a land mask,
  colours the sea by its floor (NASA's shaded relief and bathymetry: bright shelves, dark deeps, ridges and trenches)
  with the sky's reflection toward the limb and a sun glint that breaks into wave sparkle up close, shades the sun's
  real terminator with a twilight band, draws a translucent cloud shell above the
  surface (with parallax, sunset colouring, cloud shadows on the ground and lightning in thunderstorms) and an
  atmospheric limb glow. No three.js, no globe.gl.
- **A satellite infrared decoding pipeline.** NOAA's global infrared mosaic is turned into a cloud field in a Web Worker
  by comparing each pixel with the clear-sky brightness of its latitude and neighbourhood (cold, bright tops are cloud;
  the coldest are high cloud). Zoomed in, NASA GIBS's colour-mapped band-13 tiles from GOES-East, GOES-West and
  Himawari are **inverted back into brightness temperatures** (including blended and resampled colours at cloud edges),
  and their fine structure — how much colder each point is than its surroundings — sharpens the cloud tops.
- **The clouds as a camera sees them, by day.** Zoomed in where the sun is up, the same satellites' red visible band
  (every 10 minutes, read at about 2 km a pixel) is weighed against the clear ground around each pixel and the sun's height at the picture's
  time, and draws the clouds with their real shapes, texture and shading — cumulus fields, cirrus veils, storm tops.
- **A GPU tile cache for the land, sharp as you zoom.** NASA's Blue Marble tiles live in a texture array on the GPU
  (one 512-px tile a layer) with a page table saying which layer holds which tile of which level. Each pixel computes
  the level its size on screen calls for and shows the finest tile held there or coarser, each fading in as it
  arrives — so the land sharpens tile by tile while you zoom and drag, coarse levels first, never waiting for a whole
  view. The view's tiles are planned as it moves (middle first, rate-limited, de-duplicated, least recently wanted
  evicted first), and the next level's tiles for the middle of the view are fetched ahead while the network is idle.
- **Weather-model clouds where the satellite is blind.** Open-Meteo's cloud cover on a coarse world grid fills the
  poles and the low cloud infrared cannot see; it is baked into a 4096 × 2048 cloud map with domain-warped noise, a
  strip per frame, so redraws cost the CPU nothing.
- **The wind, drifting.** From the start (Layers → Wind turns it off), long, silky trails flow over the globe with the wind near the ground — a
  soft blue-white for most of it, warming to gold and rose only in a gale — curling round storms and streaming with the
  trade winds. Each trail tapers from a bright, hair-thin head to nothing at its tail, and fades in and out slowly, so
  nothing pulses. The field is Open-Meteo's hourly forecast on a 7.5° × 10° grid, read between its points along smooth
  (Catmull-Rom) curves and stepped through the hours as they pass. The particles live on a canvas of their own over the
  globe, so their motion (about thirty steps a second) never redraws the globe; the view always holds about the same
  number of trails however close you zoom.
- **The past week's earthquakes.** Turn on Earthquakes (Layers) for every quake of magnitude 2.5 or more in the past
  week, from the USGS's real-time feed (read every 5 minutes while shown): a ripple lying on the ground at each, like the
  waves from a stone dropped in water — a bright epicentre and one ring, two from magnitude 4.5, three from 6, a soft
  glow from 5 — sized by its magnitude and coloured by its age (red in the past hour, orange in the past day, gold before
  that), the newest pulsing. Together they trace the plates' edges: the Ring of Fire round the Pacific, the mid-Atlantic
  ridge. Tap one for how strong it was, where, how long ago and how deep, with a link to its USGS page (the strongest are
  also buttons for the keyboard). Some 600 ripples are drawn on a canvas of their own, a few paths per colour, so a
  turning globe redraws them for little.
- **The ISS, live, worked out in the browser.** The station's orbital elements (a TLE, fetched every few hours) are
  propagated on the page — a compact SGP4: J2's turning of the orbit's plane and perigee, drag, Greenwich sidereal time,
  the WGS-84 ellipsoid — to within about 10 km of NASA-grade trackers for a day, so it moves across the globe with its
  path ahead and behind without asking any server where it is. It is drawn at its real height (it rises over the
  globe's edge) as a small 3D model — truss, eight gold solar wings, radiators and the pressurised modules — rendered
  with WebGL2 in its real attitude (the truss across its path, the modules along it), its wings turned to face the sun
  as the real ones do, lit by the sun with a blue Earthshine from below, and dimming to Earthshine alone in the Earth's
  shadow. A line runs down to the point below; chosen, it also shows the ground its crew can see. Its panel says what
  lies below (the nearest city, the land, or which sea), its height and speed, day or night. Follow rides along at
  sixty times its speed, so the globe turns beneath it (a lap in about a minute and a half); Live keeps the camera over
  it now.
- **A song of the day, picked by the ISS.** Each day's song comes from the first city with music the station flies over
  after midnight UTC — the same for everyone — playable from the ISS's panel or the empty player.
- **Find any place as you type.** The search at the top left offers the globe's own cities and countries at once and
  any town or region on Earth a moment later (Open-Meteo's geocoding), completing the best match in place (Tab takes
  it); a place found is flown to and pinned, with its weather now.
- **Labels that stay put, however many cities.** Each city has a tier that sets the zoom it appears at; markers keep a
  minimum spacing (the most important first), pills avoid each other, the markers and the panels over the globe, keep
  their side while the globe turns, and shrink to a small temperature chip where the full pill has no room.
- **Sounds of the world.** ♪ Music marks the cities that have songs; click one (or any city of that country) and its
  song plays on a hand-drawn SVG cassette whose tape winds from reel to reel as the preview plays. Next walks the world
  west to east and the globe flies along; shuffle hops between countries. The cover, the singer's photo and the weather
  where the song is from sit beside the cassette; one volume (with mute) for every song, kept between visits; the OS
  media keys and lock screen show the song too. ♡ beside a song (in a city's list or the player) keeps it among your
  favourites, listed with your favourite cities under ★ Favorites, a tap away from playing again.

## Sounds of the world

![The globe with the music on: Omar Souleyman's "Leh Jani" playing from Baghdad, the cities with songs marked ♪, and
Baghdad's panel listing the songs from Iraq](docs/music.png)

<p align="center">
  <img src="docs/player.png" width="384" alt="The player up close: the album cover, the singer's photo, the weather in
  Baghdad, the cassette with its reels winding, the seek bar, the controls and the volume">
</p>

## Run it

Requires Node.js 20 or newer.

```bash
npm install
npm run dev
```

Then open the printed local address (usually http://localhost:5173). The globe opens turning slowly (still, if you
prefer reduced motion); drag to turn it yourself, pinch, scroll or use the `+` / `−` at its bottom right (top right on a
phone) to zoom, the arrow keys to move, and click a city for its details (on a phone they open as a sheet at the bottom). Press `/` (or click the box at the top left) to find a place, and click the
ISS for where it is and the song of the day. ♪ Music, in the middle of the top bar, turns on the music. Beside it, the
Regions menu flies to any of the seven continents (and your favourite cities); ★ Favorites lists the cities you starred
(☆ on a city's card) and the songs you hearted, kept in this browser alone; Globe starts or stops the turning; ISS rides along with the station on its
time-lapse (the globe turning beneath it); the Layers menu toggles the clouds, the wind and the ISS; and °F / °C
switches units (°F to start). The ⓘ at the bottom right says what each layer shows now and links every source.

Other scripts:

```bash
npm run typecheck   # strict TypeScript
npm test            # vitest unit tests
npm run build       # production build into dist/
npm run preview     # serve the production build locally
npm run music       # resolve scripts/music-picks.json into src/data/musicCatalog.json (needs network)
node scripts/pack-land.mjs   # pack src/geo/worldLandFine.ts into src/geo/worldLandFine.bin, the coastline the page fetches
```

### Adding a song

Add a line to `scripts/music-picks.json` — the city it belongs to (an id from `src/data/cities.ts`), the artist, the
title and a genre — and run `npm run music`. The script looks the song up in Apple's iTunes catalogue (the US store,
then the song's own country's store), keeps it only if both artist and title match, and fetches the singer's photo
from Deezer. When the search finds the wrong recording (a remix, a live take, a namesake), pin the exact track with
`"itunesId"` (and `"store"` if it is not in the US store); find the id with
`https://itunes.apple.com/search?term=ARTIST+TITLE&entity=song`. Songs already resolved are kept; `--refresh`
resolves them all again.

A WebGL2-capable browser is needed for the full globe; without it a plain SVG outline globe is drawn.

## Architecture

```
src/
  geo/        pure geometry and data: orthographic projection, sun position, WMO sky codes,
              the GIBS tile grid, Natural Earth land rings (the fine ones packed into worldLandFine.bin, a third
              of their size as code: packedLand.ts reads them)
  globe/      the renderer and its pipelines
    globeGl.ts      WebGL2 renderer: the frame shader and the cloud-map bake shader
    camera.ts       camera state outside React (drag, zoom, fly-to, tour)
    gesture.ts      a two-finger pinch's zoom
    quakeView.ts    the earthquakes' rings on their own canvas, and finding the one tapped
    detail.ts       zoom-in detail: visible box, the land's tiles as the view moves, fetch queue, worker builds
    detailWorker.ts IR tiles → temperatures → cloud fine structure; visible tiles → clouds (off the main thread)
    irDecode.ts     NASA GIBS band-13 colour map inverted to °C; fine-structure filter
    satClouds.ts    global IR mosaic → cloud / high-cloud field
    satDecode.ts, satWorker.ts   PNG decode + cloud mapping in a worker
    cloudField.ts   model grid + city reports → GPU cloud textures
    landMask.ts     land / coast / inland mask rasterised from Natural Earth
    labels.ts       label placement
    declutter.ts    which markers show where many cities crowd
    visDecode.ts    a satellite's visible band → the clouds as a camera sees them
  geo/orbit.ts      the ISS's place from its TLE (a compact SGP4); geo/below.ts what lies below a point, in words
    windField.ts    the wind grid at a moment, read between its points
    windParticles.ts, windGl.ts, windView.ts   the wind's particles, drawn on their own canvas over the globe
  data/       the browser-side fetchers, each throttled and cached
    tileFetcher.ts  NASA GIBS Blue Marble + IR tiles (Cache Storage for surface tiles)
    satellite.ts    NOAA nowCOAST GMGSI mosaic (time list + image)
    weather.ts      Open-Meteo current conditions (cities, in batches + cloud grid)
    wind.ts, useWind.ts   Open-Meteo hourly wind on its own grid, read in parts while shown
    meteoBudget.ts  the page's Open-Meteo calls in the last minute (the wind waits for room)
    places.ts, geocode.ts   the place search: the globe's cities and countries, then Open-Meteo geocoding
    iss.ts, songOfDay.ts    the ISS's elements; the song of the day the ISS picks
    quakes.ts       the past week's earthquakes from the USGS feed, read and checked
    cities.ts       the cities, with their country and tier
    music.ts        the song catalog (checked), play order, shuffle
    musicCatalog.json  generated by scripts/resolve-music.mjs
    throttle.ts     concurrency / per-minute limits, Cache Storage and localStorage helpers
    useWeather.ts, useSatellite.ts   React hooks that poll only while the page is visible
  ui/         React: App (toolbar, city panel, caption) and Globe (canvas + SVG markers + HTML labels);
              MusicDock + Cassette (the player), useMusic (the <audio> element), music.css; FavoritesPanel and
              useFavorites (the favourite cities and songs, kept in localStorage; data/favorites.ts reads them back)
scripts/      resolve-music.mjs: the hand-picked songs → the catalog; pack-land.mjs: the fine coastline → its packed file
test/         vitest unit tests for the pure modules
```

The camera lives outside React; a move writes positions straight into the SVG and label elements and redraws the
canvas, so turning the globe never re-renders React. Frames are requested only while something changes.

## Data sources & attribution

All data is fetched directly by your browser from the providers below; each answers cross-origin requests
(`Access-Control-Allow-Origin: *`). **You are responsible for respecting each provider's terms and rate limits.** The
code keeps request rates modest: Open-Meteo answers are cached in `localStorage` (cities every hour, the cloud grid
every 3 h, the wind every 12 h — read only while the wind is shown, in four parts each kept as it comes, made only when
the page's calls in the last minute leave room under 560 of Open-Meteo's 600),
the satellite time list is checked every 20 min and the ~3.5 MB mosaic is fetched only when a newer hour
is published, Blue Marble tiles are kept in the browser's Cache Storage, tile requests are capped at 6 at once and
300 a minute, tiles a service lacks are not asked again for an hour, and nothing is polled while the tab is hidden.

| Source | Used for | Terms |
| --- | --- | --- |
| **NOAA** — [nowCOAST](https://nowcoast.noaa.gov/) Global Mosaic of Geostationary Satellite Imagery (GMGSI, longwave IR) | the world's clouds | U.S. Government work, public domain. Credit: NOAA. |
| **NASA GIBS** — [Global Imagery Browse Services](https://earthdata.nasa.gov/gibs): Blue Marble Next Generation and Shaded Relief with Bathymetry; GOES-East, GOES-West and Himawari ABI/AHI band 13 clean infrared and red visible (band 2 / band 3) | land imagery, the sea's colour, zoom-in cloud detail | Free and open. Please credit: "We acknowledge the use of imagery provided by services from NASA's Global Imagery Browse Services (GIBS), part of NASA's Earth Science Data and Information System (ESDIS)." GOES imagery originates from NOAA; Himawari imagery from JMA. |
| **Natural Earth** — [naturalearthdata.com](https://www.naturalearthdata.com/) 1:50m and 1:110m land (via world-atlas) | coastlines, land mask, SVG fallback | Public domain. |
| **Open-Meteo** — [open-meteo.com](https://open-meteo.com/) Forecast and Geocoding APIs | city temperatures and conditions, model cloud grid, the wind, the place search and a found place's weather | Free for **non-commercial** use, data under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Credit: "Weather data by Open-Meteo.com". See the [terms](https://open-meteo.com/en/terms); commercial use needs an API subscription. |
| **Apple** — [iTunes Search API](https://performance-partners.apple.com/search-api) | 30-second song previews, covers, Apple Music links | Previews and artwork are Apple's and the labels'; they may be used to promote the music, linking back to it (each song links to Apple Music and YouTube). No API key; the page itself makes no API call — only the preview and cover files load. |
| **wheretheiss.at** — [API](https://wheretheiss.at/w/developer) | the ISS's orbital elements (TLE), every 6 h while the ISS is shown | Free, no key; 350 requests per 5 minutes. The orbit itself is worked out on the page. |
| **USGS** — [Earthquake Hazards Program real-time feeds](https://earthquake.usgs.gov/earthquakes/feed/) | the past week's earthquakes of magnitude 2.5 or more, every 5 min while shown | Public domain (a US Government work); no key. |
| **Deezer** — [API](https://developers.deezer.com/api) | singers' photos | Deezer's [terms](https://www.deezer.com/legal/cgu). Fetched once by `npm run music`; the page loads the photo files only. |

### Hosting it

`npm run build` writes a static site to `dist/`; any web server can serve it. The headers it should be served with are
in [`public/_headers`](public/_headers) (Netlify reads that file as it is; other servers should send the same), and
`test/csp.test.ts` checks that its Content-Security-Policy lets the page reach every host it uses. A server with a
stricter policy breaks parts of the page without an error: the place search needs `https://geocoding-api.open-meteo.com`
the ISS `https://api.wheretheiss.at` and the earthquakes `https://earthquake.usgs.gov` in `connect-src`; the player needs `https://audio-ssl.itunes.apple.com` in
`media-src`, `https://*.mzstatic.com` and `https://cdn-images.dzcdn.net` in `img-src`, and `autoplay=(self)` in the
Permissions-Policy so a song can follow the last one:

```
Content-Security-Policy: default-src 'none'; script-src 'self'; worker-src 'self'; style-src 'self'; img-src 'self' https://*.mzstatic.com https://cdn-images.dzcdn.net https://e-cdns-images.dzcdn.net; media-src https://audio-ssl.itunes.apple.com; font-src 'self'; connect-src 'self' https://api.open-meteo.com https://geocoding-api.open-meteo.com https://api.wheretheiss.at https://earthquake.usgs.gov https://gibs.earthdata.nasa.gov https://nowcoast.noaa.gov; manifest-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'; object-src 'none'; upgrade-insecure-requests
Permissions-Policy: accelerometer=(), autoplay=(self), camera=(), display-capture=(), geolocation=(), gyroscope=(), magnetometer=(), microphone=(), midi=(), payment=(), usb=(), browsing-topics=()
```

The files under `/assets/` are named by their contents, so they can be cached for a year (`Cache-Control: public,
max-age=31536000, immutable`) — but only when they exist: a 404 cached that way would outlast the next deploy. The page
itself (`index.html`) should be revalidated on each visit (`Cache-Control: no-cache`). Deploy the assets before
`index.html`.

The page shows these credits in its caption. If you fork this project, keep them.

## License

MIT — see [LICENSE](LICENSE). The data sources above have their own terms.

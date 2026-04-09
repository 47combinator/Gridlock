# GRIDLOCK 🖥️

> A retro CRT terminal map navigator built for the nostalgic hacker. Navigate the world, plot routes, and drop markers through a glowing green ASCII interface straight out of 1993.

```
╔══════════════════════════════════════════════════╗
║   GRIDLOCK NAVIGATION TERMINAL v2.1              ║
║   (C) 1993 RETROMAP SYSTEMS INC.                 ║
╚══════════════════════════════════════════════════╝
```

## Features

- CRT scanlines, flicker, and vignette — full phosphor screen aesthetic
- Boot sequence that types out system diagnostics on launch
- Real map powered by Leaflet + OpenStreetMap (no API key needed)
- Search any location by name or lat/lng coordinates
- Point-to-point routing with distance and ETA (powered by OSRM)
- GPS locate — find your current position
- Drop and manage custom markers on the map
- Distance measurement tool — click points to measure
- Three tile modes: Streets, Voyager, Dark Matter
- Quick-jump buttons for major world cities
- Live clock, coordinate display, system log, fake latency readout
- VT323 terminal font, amber/green color palette throughout

## Stack

- HTML / CSS / Vanilla JS — zero frameworks, zero build tools
- [Leaflet.js](https://leafletjs.com/) — map rendering
- [OpenStreetMap](https://www.openstreetmap.org/) — map tiles
- [CartoDB](https://carto.com/) — Voyager & Dark Matter tiles
- [Nominatim](https://nominatim.org/) — geocoding & reverse geocoding
- [OSRM](http://project-osrm.org/) — open source routing engine

## Run Locally

Just open `index.html` in your browser:

```bash
# Option 1 — direct open (Windows)
start index.html

# Option 2 — local server (recommended)
npx serve .
# then visit http://localhost:3000
```

No installs, no build step, no API keys required.

## Project Structure

```
gridlock/
├── index.html   — markup & layout
├── style.css    — CRT/retro terminal styles
├── app.js       — map logic, routing, markers, geocoding
└── README.md
```

## Screenshots

> Boot up the terminal and navigate the world in style.

## License

MIT — do whatever you want with it.

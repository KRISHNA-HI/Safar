# Side Lower 2am

Live site: **[krishna-hi.github.io/Safar](https://krishna-hi.github.io/Safar/)**

An ambient Indian sleeper train window in the browser. It runs through a full 24-hour sky cycle with drifting clouds, passing countryside, a draggable shutter, a clickable night lamp switch, and a nonstop mix of 131 Hindi film songs from 1951 to 2015.

## Controls

- Drag the window up/down for the shutter
- Click the wall switch for the night lamp
- `Space` — Play / Pause music
- `←` / `→` or `N` — Previous / Next song
- `M` — Mute / Unmute
- `L` — Night lamp
- `F` — Full screen

## Run locally

```bash
npm install
npm run dev
```

Build and tests:

```bash
npm test
npm run build
```

Music streams via the official YouTube IFrame Player API. All rights belong to the original creators.

## Panorama

The journey follows a 31,360 × 896 painting with an independently animated sky.
The browser loads fourteen 2,240-pixel WebP pages in travel order and draws
the current view across page boundaries before applying carriage motion.
The last bank joins the opening village.

The generated artwork in `public/panorama` is checked in. To regenerate it
after changing the source paintings, run `npm run dev`, open `/tools/paint.html`
in desktop Chrome or Edge, and select `public/panorama` as the export directory.
The original illustrations remain in `public/assets`.

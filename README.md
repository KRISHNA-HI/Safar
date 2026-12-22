# Side Lower 2AM

**[Ride it live → krishna-hi.github.io/safar](https://krishna-hi.github.io/safar/)**

You know that exact feeling on an overnight Indian train — everyone else is asleep, the coach is humming along in the dark, a phone is dangling from a charger above your head, and you're just staring out the side-lower window watching little village lights blink past?

That's this app.

**Side Lower 2AM** is a cozy little browser window into a moving Indian sleeper coach. Sit back, pull the shutter down if it gets too bright, flip the night lamp switch on the wall, and let 131 evergreen Hindi film songs from **1951 to 2015** keep you company while the world rolls by.

---

### What's Inside

- **A Full 24-Hour Day Out the Window** — Starts at 2:00 AM under a crescent moon and stars, drifts into foggy blue dawn, glows through a golden sunrise behind the iron bars, cruises past bright afternoon skies, cools into a burnt-orange sunset, and loops right back to night.
- **14 Hand-Painted Watercolor Sceneries** — Village huts, banyan trees, Rampur Halt station, yellow mustard fields, lotus ponds, stone bridges, phatak crossings, brick kilns, distant hills, and wide rivers — shuffled so the journey never feels like a tiny repeat loop.
- **Moody Painted Weather** — Clouds actually decide when to show up, drift past, block the moon or soften the sunbeams, and clear out on their own.
- **Living Cabin Details** — A draggable louvered shutter in front of the iron grill bars, a clickable wall switch for the dim blue sleeper night lamp, gentle track-joint bumps (`da-dum... da-dum`), and a backpack swaying smoothly while its phone charges on the wall socket.
- **Endless Old-to-New Hindi Radio (1951–2015)** — One nonstop shuffled mix of **131 classics** (Kishore, Rafi, Lata, Mukesh, Hemant, Asha, Jagjit Singh, Kumar Sanu, Udit, Sonu, KK, Shreya, Rahman, and more). No video popup, no extra tabs — just hit Play and let it roll forever.

---

### Controls & Shortcuts

- **Mouse / Touch**
  - Drag up/down on the window to slide the **shutter**.
  - Tap the **switch** on the right coach wall to flip the blue night lamp on/off.
  - Tap the **clock** to jump straight to Night, Sunrise, Day, or Sunset.
  - Use **Pause** to freeze time (the train keeps moving!) and **Speed Up** to zip through a whole day in 2 minutes instead of 15.
- **Keyboard**
  - `Space` — Play / Pause radio
  - `→` or `N` — Next song
  - `←` — Previous song
  - `M` — Mute / Unmute
  - `L` — Toggle wall night lamp
  - `F` — Full screen

---

### Run It Locally

Make sure you have [Node.js](https://nodejs.org/) installed, then:

```bash
npm install
npm run dev
```

Open `http://localhost:5173/` and enjoy the ride.

To build for production or run tests:

```bash
npm test
npm run build
npm run preview
```

---

### Note

Songs stream in the background through the official YouTube IFrame Player API — nothing is downloaded or re-hosted here. All rights to the music belong to their original creators and labels.

Built with plain HTML, CSS, JavaScript, Canvas, and Vite. No heavy frameworks, just good vibes and a window seat.

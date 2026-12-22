// Seamless 24-hour painterly watercolor sky engine (0.0 -> 24.0 hours, wrapping cleanly with zero seam).
// Includes twinkling stars, subtle crescent moon (19:00–05:15), sunrise behind the 5 bars (05:30–07:15),
// airy pastel day with sun arcing overhead (07:15–16:00), golden afternoon (16:00–17:30),
// reddish sunset descending behind the 5 bars (17:30–18:45), and dusk/blue hour (18:45–20:00).

function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function clamp(v, min, max) {
  return v < min ? min : v > max ? max : v;
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function smoothstep(edge0, edge1, x) {
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

function lerpColor(c1, c2, t) {
  return [
    Math.round(lerp(c1[0], c2[0], t)),
    Math.round(lerp(c1[1], c2[1], t)),
    Math.round(lerp(c1[2], c2[2], t))
  ];
}

function rgb(c, a = 1) {
  if (a >= 0.999) return `rgb(${c[0]},${c[1]},${c[2]})`;
  return `rgba(${c[0]},${c[1]},${c[2]},${a.toFixed(3)})`;
}

// Keyframes spanning full 0.0 -> 24.0 hours (h=0 and h=24 are IDENTICAL for seamless wraparound!)
const KEYFRAMES = [
  {
    h: 0.0, // Deep Night (matches 24.0 exactly)
    zenith: [6, 10, 26],
    mid: [13, 21, 46],
    horizon: [24, 35, 64],
    scatter: [36, 50, 82],
    rose: [28, 38, 66],
    glowAlpha: 0.16,
    stars: 1.0,
    moon: 0.94,
    night: 1.0,
    day: 0.0,
    warmEvent: 0.0,
    sunset: 0.0,
    sunCore: [255, 232, 174],
    sunHalo: [255, 182, 92],
    cloudTop: [24, 32, 56],
    cloudUnder: [52, 68, 106],
    cloudVis: 0.12,
    mistAlpha: 0.16,
    mistColor: [28, 40, 68],
    landTint: [18, 28, 52],
    landTintAlpha: 0.84,
    poleTint: [16, 22, 34],
    ambientColor: [22, 32, 54],
    ambientAlpha: 0.85,
    lampScale: 1.0
  },
  {
    h: 3.5, // Deep Night (still dark indigo, soft stars & moon)
    zenith: [7, 12, 30],
    mid: [15, 24, 52],
    horizon: [28, 40, 72],
    scatter: [42, 56, 92],
    rose: [32, 42, 74],
    glowAlpha: 0.2,
    stars: 0.96,
    moon: 0.92,
    night: 0.96,
    day: 0.0,
    warmEvent: 0.0,
    sunset: 0.0,
    sunCore: [255, 232, 174],
    sunHalo: [255, 182, 92],
    cloudTop: [28, 36, 62],
    cloudUnder: [58, 76, 118],
    cloudVis: 0.16,
    mistAlpha: 0.24,
    mistColor: [36, 50, 82],
    landTint: [22, 34, 60],
    landTintAlpha: 0.78,
    poleTint: [18, 26, 40],
    ambientColor: [26, 38, 64],
    ambientAlpha: 0.78,
    lampScale: 1.0
  },
  {
    h: 4.5, // Pre-Dawn starts — cold indigo
    zenith: [12, 20, 48],
    mid: [28, 42, 82],
    horizon: [60, 76, 118],
    scatter: [90, 108, 152],
    rose: [82, 80, 124],
    glowAlpha: 0.36,
    stars: 0.62,
    moon: 0.56,
    night: 0.7,
    day: 0.04,
    warmEvent: 0.05,
    sunset: 0.0,
    sunCore: [255, 224, 158],
    sunHalo: [255, 168, 86],
    cloudTop: [36, 46, 78],
    cloudUnder: [82, 98, 138],
    cloudVis: 0.28,
    mistAlpha: 0.36,
    mistColor: [94, 112, 148],
    landTint: [44, 60, 96],
    landTintAlpha: 0.62,
    poleTint: [26, 34, 52],
    ambientColor: [52, 70, 108],
    ambientAlpha: 0.62,
    lampScale: 0.92
  },
  {
    h: 5.25, // Dusty violet & pale rose pre-dawn
    zenith: [26, 38, 74],
    mid: [78, 72, 110],
    horizon: [176, 108, 106],
    scatter: [232, 146, 104],
    rose: [194, 106, 112],
    glowAlpha: 0.62,
    stars: 0.06,
    moon: 0.04,
    night: 0.26,
    day: 0.16,
    warmEvent: 0.42,
    sunset: 0.0,
    sunCore: [255, 228, 158],
    sunHalo: [252, 162, 82],
    cloudTop: [96, 76, 106],
    cloudUnder: [230, 154, 118],
    cloudVis: 0.56,
    mistAlpha: 0.3,
    mistColor: [188, 138, 124],
    landTint: [78, 62, 74],
    landTintAlpha: 0.46,
    poleTint: [30, 28, 38],
    ambientColor: [118, 98, 118],
    ambientAlpha: 0.46,
    lampScale: 0.56
  },
  {
    h: 6.0, // Golden Sunrise right behind the 5 horizontal bars
    zenith: [46, 84, 134],
    mid: [164, 120, 98],
    horizon: [252, 180, 90],
    scatter: [255, 226, 148],
    rose: [238, 150, 106],
    glowAlpha: 0.96,
    stars: 0.0,
    moon: 0.0,
    night: 0.0,
    day: 0.38,
    warmEvent: 1.0,
    sunset: 0.0,
    sunCore: [255, 250, 224],
    sunHalo: [255, 184, 92],
    cloudTop: [134, 98, 112],
    cloudUnder: [255, 198, 126],
    cloudVis: 0.72,
    mistAlpha: 0.22,
    mistColor: [248, 198, 136],
    landTint: [88, 56, 38],
    landTintAlpha: 0.42,
    poleTint: [28, 22, 18],
    ambientColor: [252, 204, 150],
    ambientAlpha: 0.26,
    lampScale: 0.22
  },
  {
    h: 7.25, // Pastel Morning transition to airy watercolor day
    zenith: [104, 150, 196],
    mid: [166, 194, 220],
    horizon: [234, 214, 186],
    scatter: [252, 236, 202],
    rose: [232, 202, 184],
    glowAlpha: 0.56,
    stars: 0.0,
    moon: 0.0,
    night: 0.0,
    day: 0.85,
    warmEvent: 0.32,
    sunset: 0.0,
    sunCore: [255, 250, 232],
    sunHalo: [255, 218, 152],
    cloudTop: [224, 228, 232],
    cloudUnder: [248, 226, 204],
    cloudVis: 0.56,
    mistAlpha: 0.14,
    mistColor: [234, 224, 212],
    landTint: [204, 198, 182],
    landTintAlpha: 0.12,
    poleTint: [54, 58, 62],
    ambientColor: [248, 238, 222],
    ambientAlpha: 0.16,
    lampScale: 0.08
  },
  {
    h: 11.5, // Soft Airy Watercolor Day (sun high above window frame)
    zenith: [116, 166, 212],
    mid: [176, 208, 232],
    horizon: [226, 236, 240],
    scatter: [244, 246, 236],
    rose: [220, 232, 236],
    glowAlpha: 0.28,
    stars: 0.0,
    moon: 0.0,
    night: 0.0,
    day: 1.0,
    warmEvent: 0.0,
    sunset: 0.0,
    sunCore: [255, 252, 240],
    sunHalo: [255, 236, 196],
    cloudTop: [238, 242, 244],
    cloudUnder: [212, 222, 230],
    cloudVis: 0.52,
    mistAlpha: 0.08,
    mistColor: [228, 236, 238],
    landTint: [228, 230, 222],
    landTintAlpha: 0.06,
    poleTint: [58, 62, 66],
    ambientColor: [236, 238, 236],
    ambientAlpha: 0.14,
    lampScale: 0.05
  },
  {
    h: 15.0, // Soft Afternoon
    zenith: [118, 160, 202],
    mid: [182, 204, 222],
    horizon: [236, 228, 206],
    scatter: [250, 238, 204],
    rose: [230, 218, 202],
    glowAlpha: 0.36,
    stars: 0.0,
    moon: 0.0,
    night: 0.0,
    day: 0.94,
    warmEvent: 0.14,
    sunset: 0.0,
    sunCore: [255, 248, 224],
    sunHalo: [255, 218, 152],
    cloudTop: [234, 234, 230],
    cloudUnder: [222, 214, 206],
    cloudVis: 0.54,
    mistAlpha: 0.1,
    mistColor: [236, 228, 212],
    landTint: [224, 206, 174],
    landTintAlpha: 0.12,
    poleTint: [52, 54, 56],
    ambientColor: [246, 230, 204],
    ambientAlpha: 0.16,
    lampScale: 0.07
  },
  {
    h: 16.75, // Golden Afternoon (honey-gold & soft apricot)
    zenith: [86, 118, 164],
    mid: [184, 158, 132],
    horizon: [248, 182, 110],
    scatter: [255, 212, 136],
    rose: [238, 156, 116],
    glowAlpha: 0.72,
    stars: 0.0,
    moon: 0.0,
    night: 0.0,
    day: 0.58,
    warmEvent: 0.68,
    sunset: 0.32,
    sunCore: [255, 242, 200],
    sunHalo: [255, 174, 92],
    cloudTop: [186, 146, 136],
    cloudUnder: [255, 194, 128],
    cloudVis: 0.68,
    mistAlpha: 0.16,
    mistColor: [242, 188, 136],
    landTint: [158, 98, 56],
    landTintAlpha: 0.28,
    poleTint: [38, 30, 26],
    ambientColor: [252, 192, 130],
    ambientAlpha: 0.24,
    lampScale: 0.18
  },
  {
    h: 18.08, // Rich Reddish Evening & Sunset descending behind the 5 bars!
    zenith: [54, 62, 110],
    mid: [156, 86, 98],
    horizon: [232, 100, 66],
    scatter: [255, 148, 86],
    rose: [212, 86, 92],
    glowAlpha: 0.98,
    stars: 0.0,
    moon: 0.0,
    night: 0.06,
    day: 0.12,
    warmEvent: 1.0,
    sunset: 1.0,
    sunCore: [255, 224, 168],
    sunHalo: [244, 112, 62],
    cloudTop: [108, 62, 92],
    cloudUnder: [250, 124, 84],
    cloudVis: 0.78,
    mistAlpha: 0.2,
    mistColor: [222, 116, 96],
    landTint: [104, 48, 38],
    landTintAlpha: 0.48,
    poleTint: [28, 19, 18],
    ambientColor: [238, 126, 88],
    ambientAlpha: 0.34,
    lampScale: 0.46
  },
  {
    h: 18.75, // Deep burnt crimson & magenta-red dipping below treeline
    zenith: [30, 38, 78],
    mid: [104, 58, 86],
    horizon: [188, 76, 72],
    scatter: [224, 106, 80],
    rose: [158, 68, 92],
    glowAlpha: 0.7,
    stars: 0.08,
    moon: 0.08,
    night: 0.32,
    day: 0.02,
    warmEvent: 0.56,
    sunset: 0.74,
    sunCore: [255, 188, 124],
    sunHalo: [226, 88, 58],
    cloudTop: [62, 46, 78],
    cloudUnder: [194, 88, 84],
    cloudVis: 0.56,
    mistAlpha: 0.24,
    mistColor: [148, 86, 102],
    landTint: [64, 38, 48],
    landTintAlpha: 0.6,
    poleTint: [24, 20, 28],
    ambientColor: [132, 72, 78],
    ambientAlpha: 0.52,
    lampScale: 0.76
  },
  {
    h: 19.4, // Dusk / Blue Hour — stars & crescent moon fade in
    zenith: [15, 25, 58],
    mid: [42, 52, 92],
    horizon: [86, 70, 106],
    scatter: [104, 86, 120],
    rose: [76, 62, 98],
    glowAlpha: 0.38,
    stars: 0.46,
    moon: 0.42,
    night: 0.68,
    day: 0.0,
    warmEvent: 0.1,
    sunset: 0.12,
    sunCore: [232, 132, 96],
    sunHalo: [182, 82, 76],
    cloudTop: [34, 42, 74],
    cloudUnder: [74, 72, 108],
    cloudVis: 0.3,
    mistAlpha: 0.26,
    mistColor: [72, 78, 114],
    landTint: [34, 42, 72],
    landTintAlpha: 0.72,
    poleTint: [20, 24, 38],
    ambientColor: [44, 56, 92],
    ambientAlpha: 0.68,
    lampScale: 0.94
  },
  {
    h: 20.5, // Settled Night
    zenith: [7, 12, 30],
    mid: [15, 24, 50],
    horizon: [26, 38, 70],
    scatter: [40, 54, 88],
    rose: [30, 40, 70],
    glowAlpha: 0.18,
    stars: 0.94,
    moon: 0.88,
    night: 0.96,
    day: 0.0,
    warmEvent: 0.0,
    sunset: 0.0,
    sunCore: [255, 232, 174],
    sunHalo: [255, 182, 92],
    cloudTop: [24, 32, 56],
    cloudUnder: [52, 68, 106],
    cloudVis: 0.14,
    mistAlpha: 0.18,
    mistColor: [30, 42, 70],
    landTint: [18, 28, 52],
    landTintAlpha: 0.82,
    poleTint: [16, 22, 34],
    ambientColor: [24, 34, 58],
    ambientAlpha: 0.83,
    lampScale: 1.0
  },
  {
    h: 24.0, // Deep Night (EXACT match with h=0.0 for zero-seam wraparound!)
    zenith: [6, 10, 26],
    mid: [13, 21, 46],
    horizon: [24, 35, 64],
    scatter: [36, 50, 82],
    rose: [28, 38, 66],
    glowAlpha: 0.16,
    stars: 1.0,
    moon: 0.94,
    night: 1.0,
    day: 0.0,
    warmEvent: 0.0,
    sunset: 0.0,
    sunCore: [255, 232, 174],
    sunHalo: [255, 182, 92],
    cloudTop: [24, 32, 56],
    cloudUnder: [52, 68, 106],
    cloudVis: 0.12,
    mistAlpha: 0.16,
    mistColor: [28, 40, 68],
    landTint: [18, 28, 52],
    landTintAlpha: 0.84,
    poleTint: [16, 22, 34],
    ambientColor: [22, 32, 54],
    ambientAlpha: 0.85,
    lampScale: 1.0
  }
];

export function getSkyPalette(hourRaw) {
  const hour = ((hourRaw % 24) + 24) % 24;
  let i = 0;
  while (i < KEYFRAMES.length - 2 && hour > KEYFRAMES[i + 1].h) i++;
  const a = KEYFRAMES[i];
  const b = KEYFRAMES[i + 1];
  const localT = clamp((hour - a.h) / (b.h - a.h), 0, 1);
  const e = localT * localT * (3 - 2 * localT);

  return {
    hour,
    progress: hour / 24,
    zenith: lerpColor(a.zenith, b.zenith, e),
    mid: lerpColor(a.mid, b.mid, e),
    horizon: lerpColor(a.horizon, b.horizon, e),
    scatter: lerpColor(a.scatter, b.scatter, e),
    rose: lerpColor(a.rose, b.rose, e),
    glowAlpha: lerp(a.glowAlpha, b.glowAlpha, e),
    stars: lerp(a.stars, b.stars, e),
    moon: lerp(a.moon, b.moon, e),
    night: lerp(a.night, b.night, e),
    day: lerp(a.day, b.day, e),
    warmEvent: lerp(a.warmEvent, b.warmEvent, e),
    sunset: lerp(a.sunset, b.sunset, e),
    sunCore: lerpColor(a.sunCore, b.sunCore, e),
    sunHalo: lerpColor(a.sunHalo, b.sunHalo, e),
    cloudTop: lerpColor(a.cloudTop, b.cloudTop, e),
    cloudUnder: lerpColor(a.cloudUnder, b.cloudUnder, e),
    cloudVis: lerp(a.cloudVis, b.cloudVis, e),
    mistAlpha: lerp(a.mistAlpha, b.mistAlpha, e),
    mistColor: lerpColor(a.mistColor, b.mistColor, e),
    landTint: lerpColor(a.landTint, b.landTint, e),
    landTintAlpha: lerp(a.landTintAlpha, b.landTintAlpha, e),
    poleTint: lerpColor(a.poleTint, b.poleTint, e),
    ambientColor: lerpColor(a.ambientColor, b.ambientColor, e),
    ambientAlpha: lerp(a.ambientAlpha, b.ambientAlpha, e),
    lampScale: lerp(a.lampScale, b.lampScale, e)
  };
}

export function createSkyEngine() {
  const rng = mulberry32(20260200);

  // Offscreen clean crescent moon sprite (zero sky-hole artifact when composited!)
  const moonCanvas = document.createElement('canvas');
  moonCanvas.width = 96;
  moonCanvas.height = 96;
  const mctx = moonCanvas.getContext('2d');
  mctx.beginPath();
  mctx.arc(48, 48, 22, 0, Math.PI * 2);
  const mg = mctx.createRadialGradient(40, 42, 4, 48, 48, 22);
  mg.addColorStop(0.0, 'rgba(255, 250, 236, 0.98)');
  mg.addColorStop(0.75, 'rgba(230, 234, 244, 0.94)');
  mg.addColorStop(1.0, 'rgba(196, 210, 232, 0.8)');
  mctx.fillStyle = mg;
  mctx.fill();
  mctx.globalCompositeOperation = 'destination-out';
  mctx.beginPath();
  mctx.arc(57, 43, 19.5, 0, Math.PI * 2);
  mctx.fillStyle = '#000';
  mctx.fill();
  mctx.globalCompositeOperation = 'source-over';

  // Twinkling stars across upper night sky
  const stars = [];
  for (let i = 0; i < 150; i++) {
    const roll = rng();
    let color = [234, 240, 255];
    if (roll < 0.24) color = [202, 224, 255];
    else if (roll > 0.85) color = [255, 232, 198];
    stars.push({
      x: rng(),
      y: Math.pow(rng(), 1.18) * 0.66,
      size: rng() < 0.14 ? 1.55 + rng() * 0.7 : 0.65 + rng() * 0.9,
      alpha: 0.35 + rng() * 0.65,
      twinkleSpeed: 0.7 + rng() * 2.1,
      twinklePhase: rng() * Math.PI * 2,
      color
    });
  }

  // Reusable offscreen tint buffers + tiny downsampled alpha lookup grids for zero-stall 60fps occlusion sampling!
  const cloudTintBuffers = {};
  const cloudTintKeys = {};
  const cloudAlphaMaps = {};

  function getCloudAlphaMap(key, srcCanvas) {
    if (cloudAlphaMaps[key]) return cloudAlphaMaps[key];
    const mw = 192;
    const mh = Math.max(32, Math.round((srcCanvas.height / srcCanvas.width) * mw));
    const mc = document.createElement('canvas');
    mc.width = mw;
    mc.height = mh;
    const mctx = mc.getContext('2d', { willReadFrequently: true });
    mctx.drawImage(srcCanvas, 0, 0, mw, mh);
    const pixels = mctx.getImageData(0, 0, mw, mh).data;
    const alpha = new Uint8Array(mw * mh);
    for (let i = 0; i < mw * mh; i++) {
      alpha[i] = pixels[i * 4 + 3];
    }
    cloudAlphaMaps[key] = { w: mw, h: mh, alpha };
    return cloudAlphaMaps[key];
  }

  function sampleCloudAlpha(alphaMap, u, v, flipX) {
    if (!alphaMap || u < 0 || u > 1 || v < 0 || v > 1) return 0;
    const su = flipX ? 1 - u : u;
    const px = Math.min(alphaMap.w - 1, Math.max(0, Math.floor(su * alphaMap.w)));
    const py = Math.min(alphaMap.h - 1, Math.max(0, Math.floor(v * alphaMap.h)));
    return alphaMap.alpha[py * alphaMap.w + px] / 255;
  }

  function getTintedCloudLayer(key, srcCanvas, palette) {
    const bucket = `${Math.floor(palette.hour * 10)}`;
    if (cloudTintBuffers[key] && cloudTintKeys[key] === bucket) {
      return cloudTintBuffers[key];
    }

    let buf = cloudTintBuffers[key];
    if (!buf) {
      buf = document.createElement('canvas');
      buf.width = srcCanvas.width;
      buf.height = srcCanvas.height;
      cloudTintBuffers[key] = buf;
    }
    const cctx = buf.getContext('2d');
    const w = buf.width;
    const h = buf.height;

    cctx.clearRect(0, 0, w, h);
    cctx.globalCompositeOperation = 'source-over';
    cctx.drawImage(srcCanvas, 0, 0, w, h);

    // Dynamic 24-hour watercolor cloud tinting:
    // NIGHT (20:00 - 04:30): Deep muted navy/charcoal-indigo (NEVER bright white!) so clouds visibly darken/occlude moon & stars
    // SUNRISE: warm peach, soft gold, rose-amber
    // DAY: soft airy cream-ivory with pale dove-grey undersides
    // SUNSET: rich burnt orange, crimson & dusty magenta-pink
    // DUSK: deep twilight violet
    cctx.globalCompositeOperation = 'source-atop';
    const grad = cctx.createLinearGradient(0, 0, 0, h);
    if (palette.night > 0.45) {
      const k = clamp((palette.night - 0.45) / 0.55, 0, 1);
      const topC = lerpColor(palette.cloudTop, [14, 20, 36], k);
      const botC = lerpColor(palette.cloudUnder, [22, 32, 54], k);
      grad.addColorStop(0.0, rgb(topC, lerp(0.86, 0.96, k)));
      grad.addColorStop(1.0, rgb(botC, lerp(0.82, 0.94, k)));
    } else if (palette.sunset > 0.25) {
      grad.addColorStop(0.0, rgb(palette.cloudTop, 0.62));
      grad.addColorStop(0.58, rgb(lerpColor(palette.cloudUnder, palette.horizon, 0.42), 0.78));
      grad.addColorStop(1.0, rgb(lerpColor(palette.scatter, [238, 108, 92], palette.sunset * 0.45), 0.84));
    } else if (palette.warmEvent > 0.22) {
      grad.addColorStop(0.0, rgb(palette.cloudTop, 0.52));
      grad.addColorStop(0.62, rgb(palette.cloudUnder, 0.68));
      grad.addColorStop(1.0, rgb(palette.scatter, 0.74));
    } else {
      grad.addColorStop(0.0, rgb([252, 248, 240], 0.32));
      grad.addColorStop(0.68, rgb([226, 232, 238], 0.24));
      grad.addColorStop(1.0, rgb([194, 204, 214], 0.3));
    }
    cctx.fillStyle = grad;
    cctx.fillRect(0, 0, w, h);
    cctx.globalCompositeOperation = 'source-over';

    cloudTintKeys[key] = bucket;
    return buf;
  }

  // Smoothed celestial cloud coverage values (0..1) so blooms never flicker
  let moonCloudCoverSmooth = 0;
  let sunCloudCoverSmooth = 0;

  // Continuous 24-hour sun geometry:
  // Rises behind bars (05:30-07:15), arcs overhead above window frame during midday (07:15-16:00),
  // descends back behind bars as a reddish sun (17:00-18:55).
  function computeSun(hour, rx, ry, rw, rh, horizonY) {
    const sunriseH = 5.5;
    const sunsetH = 18.85;
    const daySpan = sunsetH - sunriseH;
    const normDay = (hour - sunriseH) / daySpan; // 0..1 across daylight

    // Smooth visibility envelope peaking when sun is in/near window view
    const inHorizonBand =
      smoothstep(5.32, 5.75, hour) * (1 - smoothstep(18.55, 19.05, hour));

    // Normalized elevation: 0 at horizon, 1 at solar noon (arcs well above window top!)
    const elevSin = Math.sin(clamp(normDay, 0, 1) * Math.PI);
    const sunY = lerp(horizonY + rh * 0.08, ry - rh * 0.68, Math.pow(elevSin, 0.92));

    // Sun glides left-to-right across the day: sunrise left (~0.33), sunset right (~0.66)
    const sunX = rx + rw * lerp(0.32, 0.66, clamp(normDay, 0, 1));

    // Visible specifically inside/near the window aperture (sunrise & sunset events behind the 5 bars)
    const insideWindow =
      smoothstep(ry - rh * 0.22, ry + rh * 0.06, sunY) *
      (1 - smoothstep(horizonY + rh * 0.02, horizonY + rh * 0.14, sunY));

    const visibility = inHorizonBand * insideWindow;

    return {
      x: sunX,
      y: sunY,
      radius: Math.max(22, Math.min(rw, rh) * 0.082),
      visibility,
      horizonFactor: inHorizonBand,
      elevation: elevSin,
      normalizedX: (sunX - rx) / Math.max(1, rw),
      normalizedY: (sunY - ry) / Math.max(1, rh),
      isEvening: hour > 12.0
    };
  }

  function render(ctx, rect, hourRaw, elapsedSec, assets, weather) {
    const { x: rx, y: ry, w: rw, h: rh } = rect;
    const horizonY = ry + rh * 0.675;
    const palette = getSkyPalette(hourRaw);
    const hour = palette.hour;

    // 1. Seamless 24-hour painterly vertical sky gradient
    const skyGrad = ctx.createLinearGradient(rx, ry, rx, horizonY + rh * 0.1);
    skyGrad.addColorStop(0.0, rgb(palette.zenith));
    skyGrad.addColorStop(0.46, rgb(palette.mid));
    skyGrad.addColorStop(0.76, rgb(lerpColor(palette.mid, palette.rose, 0.52)));
    skyGrad.addColorStop(0.93, rgb(palette.horizon));
    skyGrad.addColorStop(1.0, rgb(palette.scatter));
    ctx.fillStyle = skyGrad;
    ctx.fillRect(rx, ry, rw, rh);

    // 2. Twinkling night stars
    if (palette.stars > 0.01) {
      for (let i = 0; i < stars.length; i++) {
        const s = stars[i];
        const heightFade = clamp(1 - s.y / 0.68, 0, 1);
        const twinkle = 0.66 + 0.34 * Math.sin(elapsedSec * s.twinkleSpeed + s.twinklePhase);
        const a = s.alpha * palette.stars * twinkle * (0.28 + 0.72 * heightFade);
        if (a < 0.02) continue;

        const sx = rx + s.x * rw;
        const sy = ry + s.y * rh;
        if (s.size > 1.45) {
          ctx.beginPath();
          ctx.arc(sx, sy, s.size * 1.55, 0, Math.PI * 2);
          ctx.fillStyle = rgb(s.color, a * 0.2);
          ctx.fill();
          ctx.beginPath();
          ctx.arc(sx, sy, s.size * 0.68, 0, Math.PI * 2);
          ctx.fillStyle = rgb(s.color, a);
          ctx.fill();
        } else {
          ctx.fillStyle = rgb(s.color, a);
          ctx.fillRect(sx, sy, s.size, s.size);
        }
      }
    }

    // 3. Compute Moon & Sun coordinates BEFORE clouds so exact layer order is enforced:
    //    1. Sky gradient + horizon haze
    //    2. Stars (drawn above)
    //    3. Moon disc / Sun disc
    //    4. Active painted watercolor cloud layers (occluding stars, moon, and sun!)
    //    5. Soft moonlight / sunlight atmospheric bloom bleeding gently on top
    const moonHour = hour >= 12 ? hour - 19.0 : hour + 5.0;
    const moonT = clamp(moonHour / 10.25, 0, 1);
    const moonX = rx + rw * lerp(0.18, 0.8, moonT);
    const moonY = ry + rh * lerp(0.32, 0.16, Math.sin(moonT * Math.PI));
    const moonDrawSize = Math.max(46, Math.min(rw, rh) * 0.16);

    const sun = computeSun(hour, rx, ry, rw, rh, horizonY);

    // Wide horizontal atmospheric scatter (peach/amber at dawn, burnt-orange/crimson at sunset)
    const broadBandH = rh * lerp(0.3, 0.54, Math.max(palette.warmEvent, palette.day * 0.25));
    const wideBandGrad = ctx.createLinearGradient(rx, horizonY - broadBandH, rx, horizonY + rh * 0.08);
    wideBandGrad.addColorStop(0.0, rgb(palette.rose, 0));
    wideBandGrad.addColorStop(0.45, rgb(palette.rose, palette.glowAlpha * 0.26));
    wideBandGrad.addColorStop(0.78, rgb(palette.horizon, palette.glowAlpha * 0.52));
    wideBandGrad.addColorStop(1.0, rgb(palette.scatter, palette.glowAlpha * 0.64));
    ctx.fillStyle = wideBandGrad;
    ctx.fillRect(rx, horizonY - broadBandH, rw, broadBandH + rh * 0.1);

    // 3a. Moon disc (drawn behind active passing night clouds!)
    if (palette.moon > 0.02) {
      ctx.save();
      ctx.globalAlpha = palette.moon * 0.96;
      ctx.drawImage(moonCanvas, moonX - moonDrawSize * 0.5, moonY - moonDrawSize * 0.5, moonDrawSize, moonDrawSize);
      ctx.restore();
    }

    // 3b. Sun disc + horizon scatter (drawn behind active passing clouds!)
    if (palette.warmEvent > 0.06 || sun.visibility > 0.02) {
      const scatterY = clamp(sun.y, ry + rh * 0.22, horizonY + rh * 0.02);
      ctx.save();
      ctx.translate(sun.x, scatterY);
      ctx.scale(1.75, 0.86);
      const rWide = rw * lerp(0.32, 0.52, palette.warmEvent);
      const outerGrad = ctx.createRadialGradient(0, 0, 4, 0, 0, rWide);
      outerGrad.addColorStop(0.0, rgb(palette.scatter, 0.56 * palette.glowAlpha * Math.max(palette.warmEvent, sun.visibility)));
      outerGrad.addColorStop(0.28, rgb(palette.horizon, 0.34 * palette.glowAlpha * Math.max(palette.warmEvent, sun.visibility)));
      outerGrad.addColorStop(0.62, rgb(palette.rose, 0.14 * palette.glowAlpha));
      outerGrad.addColorStop(1.0, rgb(palette.rose, 0));
      ctx.fillStyle = outerGrad;
      ctx.beginPath();
      ctx.arc(0, 0, rWide, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      if (sun.visibility > 0.02) {
        const sunR = sun.radius;
        const flatten = lerp(1.12, 1.0, clamp(sun.elevation * 2.2, 0, 1));
        ctx.save();
        ctx.translate(sun.x, sun.y);
        ctx.scale(flatten, 1 / flatten);
        const discGrad = ctx.createRadialGradient(0, -sunR * 0.1, sunR * 0.12, 0, 0, sunR * 1.18);
        discGrad.addColorStop(0.0, rgb([255, 252, 236], 0.96 * sun.visibility));
        discGrad.addColorStop(0.56, rgb(palette.sunCore, 0.92 * sun.visibility));
        discGrad.addColorStop(0.82, rgb(palette.sunHalo, 0.58 * sun.visibility));
        discGrad.addColorStop(1.0, rgb(palette.horizon, 0));
        ctx.fillStyle = discGrad;
        ctx.beginPath();
        ctx.arc(0, 0, sunR * 1.18, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }

    // 4. Active Probabilistic Watercolor Cloud Layers (max 2 active, wide gaps, occluding stars/moon/sun!)
    let moonCoverRaw = 0;
    let sunCoverRaw = 0;
    const cloudAssets = assets && assets.clouds;
    if (cloudAssets && weather) {
      const layerStates = weather.getLayers();
      for (let i = 0; i < layerStates.length; i++) {
        const ls = layerStates[i];
        if (ls.opacity < 0.015) continue;
        const rawCanvas = cloudAssets[ls.key];
        if (!rawCanvas) continue;

        const tinted = getTintedCloudLayer(ls.key, rawCanvas, palette);
        const alphaMap = getCloudAlphaMap(ls.key, rawCanvas);
        const drawH = rh * ls.hFrac;
        const drawW = Math.max(rw * 1.42, drawH * (tinted.width / tinted.height));
        const drawX = rx + ls.bankX * rw;
        const drawY = ry + rh * ls.yFrac;

        // Skip rendering if this drifting bank is completely inside its clear gap off-screen
        if (drawX + drawW < rx - 20 || drawX > rx + rw + 20) continue;

        // Sample actual painted cloud pixel alpha directly under Moon and Sun for true real-time occlusion!
        const mu = (moonX - drawX) / drawW;
        const mv = (moonY - drawY) / drawH;
        const mSample = sampleCloudAlpha(alphaMap, mu, mv, ls.flipX) * ls.opacity;
        moonCoverRaw = 1 - (1 - moonCoverRaw) * (1 - clamp(mSample * 1.25, 0, 1));

        const su = (sun.x - drawX) / drawW;
        const sv = (sun.y - drawY) / drawH;
        const sSample = sampleCloudAlpha(alphaMap, su, sv, ls.flipX) * ls.opacity;
        sunCoverRaw = 1 - (1 - sunCoverRaw) * (1 - clamp(sSample * 1.25, 0, 1));

        ctx.save();
        ctx.globalAlpha = ls.opacity;
        if (ls.flipX) {
          ctx.translate(drawX + drawW, drawY);
          ctx.scale(-1, 1);
          ctx.drawImage(tinted, 0, 0, drawW, drawH);
        } else {
          ctx.drawImage(tinted, drawX, drawY, drawW, drawH);
        }
        ctx.restore();
      }
    }

    // Smooth exponential damping so glow & sunbeams never flicker sharply
    moonCloudCoverSmooth += (moonCoverRaw - moonCloudCoverSmooth) * 0.12;
    sunCloudCoverSmooth += (sunCoverRaw - sunCloudCoverSmooth) * 0.12;

    // 5. Soft Atmospheric Halo / Silver-Moonlight & Sunlight Bloom drawn ON TOP of clouds!
    if (palette.moon > 0.02) {
      // Soft silver-blue halo bleeds subtly through passing clouds (moonGlow *= 1 - 0.55 * moonCloudCover)
      const moonGlowFactor = 1 - 0.55 * moonCloudCoverSmooth;
      const haloR = moonDrawSize * lerp(0.95, 1.35, moonCloudCoverSmooth);
      const mHalo = ctx.createRadialGradient(moonX, moonY, moonDrawSize * 0.1, moonX, moonY, haloR);
      mHalo.addColorStop(0.0, `rgba(210, 226, 252, ${(0.28 * palette.moon * moonGlowFactor).toFixed(3)})`);
      mHalo.addColorStop(0.5, `rgba(148, 178, 226, ${(0.1 * palette.moon * moonGlowFactor).toFixed(3)})`);
      mHalo.addColorStop(1.0, 'rgba(130, 160, 214, 0)');
      ctx.fillStyle = mHalo;
      ctx.beginPath();
      ctx.arc(moonX, moonY, haloR, 0, Math.PI * 2);
      ctx.fill();
    }

    if (sun.visibility > 0.02) {
      // Soften direct solar glare smoothly behind clouds, brightening again as sun breaks out!
      const sunHaloFactor = 1 - 0.55 * sunCloudCoverSmooth;
      const haloR = sun.radius * 3.6;
      const haloGrad = ctx.createRadialGradient(sun.x, sun.y, sun.radius * 0.35, sun.x, sun.y, haloR);
      haloGrad.addColorStop(0.0, rgb(palette.sunCore, 0.56 * sun.visibility * sunHaloFactor));
      haloGrad.addColorStop(0.32, rgb(palette.sunHalo, 0.34 * sun.visibility * sunHaloFactor));
      haloGrad.addColorStop(0.68, rgb(palette.horizon, 0.14 * sun.visibility * sunHaloFactor));
      haloGrad.addColorStop(1.0, rgb(palette.horizon, 0));
      ctx.fillStyle = haloGrad;
      ctx.beginPath();
      ctx.arc(sun.x, sun.y, haloR, 0, Math.PI * 2);
      ctx.fill();
    }

    sun.cloudCover = sunCloudCoverSmooth;

    return {
      palette,
      horizonY,
      sun,
      moonCloudCover: moonCloudCoverSmooth,
      sunCloudCover: sunCloudCoverSmooth
    };
  }

  return { render };
}

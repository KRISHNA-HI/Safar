// Asset preloader with SCENERY_MANIFEST (scenery_1 through scenery_14),
// progressive non-blocking decode, and smooth anti-aliased near-white edge knockout
// for crisp, halo-free watercolor PNGs at 60fps on desktop and mobile.

export const SCENERY_MANIFEST = [
  { id: 'scenery_1',  src: './assets/scenery_1.png',  type: 'rural',   water: false, wideRiver: false, noForegroundBushes: false, label: 'Village huts & banyan' },
  { id: 'scenery_2',  src: './assets/scenery_2.png',  type: 'river',   water: true,  wideRiver: false, noForegroundBushes: true,  label: 'Riverbank, stone arch bridge & temple' },
  { id: 'scenery_3',  src: './assets/scenery_3.png',  type: 'town',    water: false, wideRiver: false, noForegroundBushes: false, label: 'Phatak crossing & chai stall' },
  { id: 'scenery_4',  src: './assets/scenery_4.png',  type: 'rural',   water: false, wideRiver: false, noForegroundBushes: false, label: 'Sugarcane fields & bhatta kiln' },
  { id: 'scenery_5',  src: './assets/scenery_5.png',  type: 'hills',   water: true,  wideRiver: false, noForegroundBushes: false, label: 'Distant hills, winding river & terraced fields' },
  { id: 'scenery_6',  src: './assets/scenery_6.png',  type: 'station', water: false, wideRiver: false, noForegroundBushes: true,  label: 'Rampur Halt station & banyan' },
  { id: 'scenery_7',  src: './assets/scenery_7.png',  type: 'river',   water: true,  wideRiver: false, noForegroundBushes: true,  label: 'Lotus pond with egrets & wooden jetty' },
  { id: 'scenery_8',  src: './assets/scenery_8.png',  type: 'rural',   water: false, wideRiver: false, noForegroundBushes: false, label: 'Yellow mustard fields & brick well' },
  { id: 'scenery_9',  src: './assets/scenery_9.png',  type: 'town',    water: false, wideRiver: false, noForegroundBushes: false, label: 'Rural town bazaar & crossing' },
  { id: 'scenery_10', src: './assets/scenery_10.png', type: 'river',   water: true,  wideRiver: false, noForegroundBushes: true,  label: 'Multi-arch stone bridge & temple ghat' },
  { id: 'scenery_11', src: './assets/scenery_11.png', type: 'river',   water: true,  wideRiver: false, noForegroundBushes: true,  label: 'Irrigation canal & bathing buffaloes' },
  { id: 'scenery_12', src: './assets/scenery_12.png', type: 'hills',   water: false, wideRiver: false, noForegroundBushes: false, label: 'Distant mountains behind bhatta kiln' },
  { id: 'scenery_13', src: './assets/scenery_13.png', type: 'river',   water: true,  wideRiver: false, noForegroundBushes: true,  label: 'Steel truss railway bridge over river' },
  { id: 'scenery_14', src: './assets/scenery_14.png', type: 'river',   water: true,  wideRiver: true,  noForegroundBushes: true,  label: 'Wide open river toward horizon' }
];

function loadImage(src) {
  return new Promise((resolve) => {
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function yieldFrame() {
  return new Promise((resolve) => setTimeout(resolve, 0));
}

// Clean stray near-white sky fringes/halos and scale large illustrations to crisp GPU-friendly canvases
function processAlphaCanvas(img, maxWidth, cropTopFrac = 0, cropBotFrac = 1, knockoutWhite = true) {
  if (!img || img.naturalWidth === 0) return null;

  const sy = Math.floor(img.naturalHeight * cropTopFrac);
  const sh = Math.ceil(img.naturalHeight * (cropBotFrac - cropTopFrac));
  const sw = img.naturalWidth;

  const scale = Math.min(1, maxWidth / sw);
  const dw = Math.max(1, Math.round(sw * scale));
  const dh = Math.max(1, Math.round(sh * scale));

  const c = document.createElement('canvas');
  c.width = dw;
  c.height = dh;
  const ctx = c.getContext('2d', { willReadFrequently: knockoutWhite });
  ctx.drawImage(img, 0, sy, sw, sh, 0, 0, dw, dh);

  if (knockoutWhite) {
    const imgData = ctx.getImageData(0, 0, dw, dh);
    const d = imgData.data;

    for (let i = 0; i < d.length; i += 4) {
      const a = d[i + 3];
      if (a === 0) continue;

      const r = d[i];
      const g = d[i + 1];
      const b = d[i + 2];
      const minC = Math.min(r, g, b);
      const maxC = Math.max(r, g, b);
      const chroma = maxC - minC;
      const lum = r * 0.299 + g * 0.587 + b * 0.114;

      // Clean near-white sky background & soft halo edges while protecting solid interior whites
      if (a < 248 && lum > 240 && chroma < 16) {
        d[i + 3] = 0;
      } else if (a < 235 && lum > 205 && chroma < 24) {
        const fade = Math.max(0, Math.min(1, (242 - lum) / 37));
        d[i + 3] = Math.round(a * fade * 0.68);
        d[i] = Math.round(r * 0.84);
        d[i + 1] = Math.round(g * 0.84);
        d[i + 2] = Math.round(b * 0.84);
      }
    }
    ctx.putImageData(imgData, 0, 0);
  }

  return c;
}

export const CLOUD_MANIFEST = {
  high:   './assets/clouds_high.png',
  mid:    './assets/clouds_mid.png',
  strato: './assets/clouds_strato.png',
  low:    './assets/clouds_low.png'
};

// Prepare watercolor cloud strip: preserves delicate semi-transparent washes while gently
// clearing opaque pure-white backgrounds if present, plus soft horizontal edge feathering
// so cloud banks drift & wrap endlessly with zero hard vertical cut lines.
function processCloudCanvas(img, maxWidth = 1280) {
  if (!img || img.naturalWidth === 0) return null;
  const sw = img.naturalWidth;
  const sh = img.naturalHeight;
  const scale = Math.min(1, maxWidth / sw);
  const dw = Math.max(1, Math.round(sw * scale));
  const dh = Math.max(1, Math.round(sh * scale));

  const c = document.createElement('canvas');
  c.width = dw;
  c.height = dh;
  const ctx = c.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(img, 0, 0, dw, dh);

  // Check corner pixel: if opaque white, run gentle soft-alpha white knockout
  const tl = ctx.getImageData(2, 2, 1, 1).data;
  if (tl[3] > 200 && tl[0] > 235 && tl[1] > 235 && tl[2] > 235) {
    const imgData = ctx.getImageData(0, 0, dw, dh);
    const d = imgData.data;
    for (let i = 0; i < d.length; i += 4) {
      const r = d[i];
      const g = d[i + 1];
      const b = d[i + 2];
      const lum = r * 0.299 + g * 0.587 + b * 0.114;
      const chroma = Math.max(r, g, b) - Math.min(r, g, b);
      if (lum > 246 && chroma < 14) {
        d[i + 3] = 0;
      } else if (lum > 218 && chroma < 22) {
        const t = (246 - lum) / 28;
        d[i + 3] = Math.round(d[i + 3] * Math.max(0, Math.min(1, t)));
      }
    }
    ctx.putImageData(imgData, 0, 0);
  }

  // Soft horizontal edge feathering (9% left & right) so repeating cloud layers never pop
  ctx.globalCompositeOperation = 'destination-in';
  const fadeGrad = ctx.createLinearGradient(0, 0, dw, 0);
  fadeGrad.addColorStop(0.0, 'rgba(0,0,0,0)');
  fadeGrad.addColorStop(0.09, 'rgba(0,0,0,1)');
  fadeGrad.addColorStop(0.91, 'rgba(0,0,0,1)');
  fadeGrad.addColorStop(1.0, 'rgba(0,0,0,0)');
  ctx.fillStyle = fadeGrad;
  ctx.fillRect(0, 0, dw, dh);
  ctx.globalCompositeOperation = 'source-over';

  return c;
}

export function createAssetStore() {
  const store = {
    coachFrame: null,
    shutter: null,
    bagPhone: null,
    foliage: null,
    clouds: { high: null, mid: null, strato: null, low: null },
    sceneryManifest: SCENERY_MANIFEST,
    sceneries: new Array(SCENERY_MANIFEST.length).fill(null),
    loadedCount: 0,
    complete: false,
    ready: false
  };

  const foliageReady = loadImage('./assets/trackside.png').then(image => { store.foliage = image; });

  async function loadAll() {
    // 1. Load core cabin chrome, 4 cloud layers + first 3 sceneries eagerly for instant first frame
    const [
      coachFrame,
      shutter,
      bagRaw,
      cHigh,
      cMid,
      cStrato,
      cLow,
      ...initialRaw
    ] = await Promise.all([
      loadImage('./assets/coach_frame.png'),
      loadImage('./assets/shutter.png'),
      loadImage('./assets/prop_bag_phone.png'),
      loadImage(CLOUD_MANIFEST.high),
      loadImage(CLOUD_MANIFEST.mid),
      loadImage(CLOUD_MANIFEST.strato),
      loadImage(CLOUD_MANIFEST.low),
      ...SCENERY_MANIFEST.slice(0, 3).map((item) => loadImage(item.src))
    ]);

    store.coachFrame = coachFrame;
    store.shutter = shutter;
    store.bagPhone = processAlphaCanvas(bagRaw, 900, 0, 1, true);
    store.clouds.high = processCloudCanvas(cHigh, 1280);
    store.clouds.mid = processCloudCanvas(cMid, 1280);
    store.clouds.strato = processCloudCanvas(cStrato, 1280);
    store.clouds.low = processCloudCanvas(cLow, 1280);

    // Keep full coordinates for the measured horizons and bridge approach masks.
    for (let i = 0; i < initialRaw.length; i++) {
      store.sceneries[i] = processAlphaCanvas(initialRaw[i], 1600, 0, 1.0, true);
      if (store.sceneries[i]) store.loadedCount++;
    }
    store.ready = true;

    // 2. Load & halo-clean remaining 11 scenery strips progressively without stalling 60fps rendering
    const restPromises = SCENERY_MANIFEST.slice(3).map(async (item, offset) => {
      const idx = 3 + offset;
      const raw = await loadImage(item.src);
      await yieldFrame();
      store.sceneries[idx] = processAlphaCanvas(raw, 1600, 0, 1.0, true);
      if (store.sceneries[idx]) store.loadedCount++;
    });

    await Promise.all([...restPromises, foliageReady]);
    store.complete = true;
    return store;
  }

  store.loading = loadAll();
  return store;
}

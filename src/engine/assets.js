import { LAP } from './route.js';

export const SCENERY_MANIFEST = [
  { id: 'scenery_1',  src: './panorama/view-1.webp',  type: 'rural',   water: false, wideRiver: false, noForegroundBushes: false, label: 'Village huts & banyan' },
  { id: 'scenery_2',  src: './panorama/view-2.webp',  type: 'river',   water: true,  wideRiver: false, noForegroundBushes: true,  label: 'Riverbank, stone arch bridge & temple' },
  { id: 'scenery_3',  src: './panorama/view-3.webp',  type: 'town',    water: false, wideRiver: false, noForegroundBushes: false, label: 'Phatak crossing & chai stall' },
  { id: 'scenery_4',  src: './panorama/view-4.webp',  type: 'rural',   water: false, wideRiver: false, noForegroundBushes: false, label: 'Sugarcane fields & bhatta kiln' },
  { id: 'scenery_5',  src: './panorama/view-5.webp',  type: 'hills',   water: true,  wideRiver: false, noForegroundBushes: false, label: 'Distant hills, winding river & terraced fields' },
  { id: 'scenery_6',  src: './panorama/view-6.webp',  type: 'station', water: false, wideRiver: false, noForegroundBushes: true,  label: 'Rampur Halt station & banyan' },
  { id: 'scenery_7',  src: './panorama/view-7.webp',  type: 'river',   water: true,  wideRiver: false, noForegroundBushes: true,  label: 'Lotus pond with egrets & wooden jetty' },
  { id: 'scenery_8',  src: './panorama/view-8.webp',  type: 'rural',   water: false, wideRiver: false, noForegroundBushes: false, label: 'Yellow mustard fields & brick well' },
  { id: 'scenery_9',  src: './panorama/view-9.webp',  type: 'town',    water: false, wideRiver: false, noForegroundBushes: false, label: 'Rural town bazaar & crossing' },
  { id: 'scenery_10', src: './panorama/view-10.webp', type: 'river',   water: true,  wideRiver: false, noForegroundBushes: true,  label: 'Multi-arch stone bridge & temple ghat' },
  { id: 'scenery_11', src: './panorama/view-11.webp', type: 'river',   water: true,  wideRiver: false, noForegroundBushes: true,  label: 'Irrigation canal & bathing buffaloes' },
  { id: 'scenery_12', src: './panorama/view-12.webp', type: 'hills',   water: false, wideRiver: false, noForegroundBushes: false, label: 'Distant mountains behind bhatta kiln' },
  { id: 'scenery_13', src: './panorama/view-13.webp', type: 'river',   water: true,  wideRiver: false, noForegroundBushes: true,  label: 'Steel truss railway bridge over river' },
  { id: 'scenery_14', src: './panorama/view-14.webp', type: 'river',   water: true,  wideRiver: true,  noForegroundBushes: true,  label: 'Wide open river toward horizon' }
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
  high:   './panorama/clouds-high.webp',
  mid:    './panorama/clouds-mid.webp',
  strato: './panorama/clouds-strato.webp',
  low:    './panorama/clouds-low.webp'
};

// Keep the translucent washes of the WebP artwork intact.
function processCloudCanvas(img) {
  if (!img || !img.naturalWidth) return null;
  const c = document.createElement('canvas');
  const dw = c.width = img.naturalWidth;
  const dh = c.height = img.naturalHeight;
  const ctx = c.getContext('2d');
  ctx.drawImage(img, 0, 0);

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
    // Decode in travel order. The first two pages cover the opening window
    // and the first boundary even if the rest of the lap downloads slowly.
    async function loadPage(idx) {
      const src = SCENERY_MANIFEST[idx].src;
      const image = await loadImage(src) || await loadImage(src);
      store.sceneries[idx] = image;
      if (image) store.loadedCount++;
    }
    const [coachFrame, shutter, bagRaw, ...clouds] = await Promise.all([
      loadImage('./assets/coach_frame.png'),
      loadImage('./assets/shutter.png'),
      loadImage('./assets/prop_bag_phone.png'),
      ...Object.values(CLOUD_MANIFEST).map(loadImage),
      ...LAP.slice(0,2).map(loadPage)
    ]);
    store.coachFrame = coachFrame;
    store.shutter = shutter;
    store.bagPhone = processAlphaCanvas(bagRaw, 900);
    Object.keys(CLOUD_MANIFEST).forEach((key,i) => {
      store.clouds[key] = processCloudCanvas(clouds[i]);
    });
    store.ready = true;
    for (let n=2; n<LAP.length; n+=2) {
      await Promise.all(LAP.slice(n,n+2).map(loadPage));
    }
    await foliageReady;
    store.complete = true;
    return store;
  }

  store.loading = loadAll();
  return store;
}

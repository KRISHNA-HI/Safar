// Developer-only renderer. Run under Vite with the original watercolours in public/assets.
import { terrain, LAP, PAGE, HEIGHT, OVERLAP, GROUND, prepareBridge } from '../src/engine/route.js';

function surface(width, height) {
  const c = document.createElement('canvas');
  c.width = width;
  c.height = height;
  return c.getContext('2d', {willReadFrequently: true});
}

async function load(name) {
  const img = new Image();
  img.src = '/assets/' + name + '.png';
  await img.decode();
  return img;
}

const width = PAGE + OVERLAP;
async function paintScene(idx, village) {
  const src = idx === 0 ? village : await load('scenery_' + (idx+1));
  const meta = terrain[idx];
  const art = meta.bridge ? prepareBridge(src, village) : src;
  const ctx = surface(width, HEIGHT);
  ctx.imageSmoothingQuality = 'high';
  const h = GROUND / (1 - meta.horizon / .978);
  ctx.drawImage(art, art.width*.023, 0, art.width*.954, art.height*.978, 0, HEIGHT-h, width, h);
  return ctx;
}

// Trace a path down the overlap through similarly coloured pixels. Keep the
// horizon airy by following transparent sky around treetops. On the ground
// choose one bank at a time, with only a few pixels of softened paint.
function join(left, right, id) {
  const w = OVERLAP, h = HEIGHT;
  const a = left.getImageData(PAGE,0,w,h);
  const b = right.getImageData(0,0,w,h);
  const A = a.data, B = b.data;
  const costs = new Float32Array(w*h);
  const parent = new Int16Array(w*h);
  const margin = 48;
  for (let y=0; y<h; y++) {
    for (let x=margin; x<w-margin; x++) {
      const p = y*w+x, i = p*4;
      const colour = Math.abs(A[i]-B[i])+Math.abs(A[i+1]-B[i+1])+Math.abs(A[i+2]-B[i+2]);
      costs[p] = colour + Math.abs(A[i+3]-B[i+3])*2 + .09*Math.abs(x-w/2);
      if (!y) continue;
      let best = Infinity;
      for (let k=Math.max(margin,x-3); k<=Math.min(w-margin-1,x+3); k++) {
        const c = costs[p-w+k-x] + 4*Math.abs(x-k);
        if (c < best) { best = c; parent[p] = k; }
      }
      costs[p] += best;
    }
  }
  let cut = margin;
  for (let x=margin; x<w-margin; x++) {
    if (costs[(h-1)*w+x] < costs[(h-1)*w+cut]) cut=x;
  }
  for (let y=h-1; y>=0; y--) {
    for (let x=0; x<w; x++) {
      const i = (y*w+x)*4;
      // Feather the outermost leaves of the two bridge banks into open sky.
      const canopy = (id===13 || id===11) ? Math.min(1, Math.max(0,(576-y)/120)) : 0;
      const seam = cut + canopy*((id===13 ? 232 : 144)-cut);
      const t = Math.min(1,Math.max(0,.5 + (x-seam)/(32+184*canopy)));
      const f = t*t*(3-2*t);
      // Weight colour by coverage so transparent sky doesn't add a dark edge.
      const l = A[i+3]*(1-f), r = B[i+3]*f;
      if (l+r > 0) {
        for (let c=0; c<3; c++) A[i+c] = (A[i+c]*l + B[i+c]*r)/(l+r);
      }
      A[i+3] = l+r;
    }
    cut = parent[y*w+cut];
  }
  left.putImageData(a,PAGE,0);
  right.putImageData(a,0,0);
}

export async function paint() {
  const master = surface(PAGE * LAP.length,HEIGHT);
  const village = await load('scenery_1');
  const first = await paintScene(LAP[0],village);
  let left = first;
  for (let n=0;n<LAP.length;n++) {
    const right = n+1 === LAP.length ? first : await paintScene(LAP[n+1],village);
    join(left,right,LAP[n]+1);
    master.drawImage(left.canvas, OVERLAP/2,0,PAGE,HEIGHT, n*PAGE,0,PAGE,HEIGHT);
    left = right;
  }
  master.clearRect(0,0,OVERLAP/2,HEIGHT);
  master.drawImage(first.canvas,OVERLAP/2,0,OVERLAP/2,HEIGHT,0,0,OVERLAP/2,HEIGHT);
  await paintEmbankments(master);
  return master.canvas;
}

export function pageImage(master,n) {
  const out = surface(PAGE,HEIGHT);
  out.drawImage(master,n*PAGE,0,PAGE,HEIGHT,0,0,PAGE,HEIGHT);
  return out.canvas.toDataURL('image/webp',.96);
}

// Anchor the track ends, abutments and river margins in the foreground.
async function paintEmbankments(master) {
  const sheet = new Image();
  sheet.src = '/tools/embankment.png';
  await sheet.decode();
  const plants = [[0,592],[597,630],[1231,689]];
  // Left scene, plant, displacement from boundary, width, height, base.
  const banks = [
    [4,1,-12,274,298,947],
    [3,2,2,354,393,990],
    [6,1,-41,-245,347,952],
    [9,0,42,456,655,941],
    [11,2,34,-335,413,948],
    [13,1,-64,285,362,933],
    [14,2,59,536,719,944]
  ];
  master.imageSmoothingQuality = 'high';
  master.filter = 'saturate(62%) hue-rotate(12deg) brightness(.9)';
  for (const [id,type,dx,w,h,base] of banks) {
    const [sx,sw] = plants[type];
    master.save();
    master.translate((LAP.indexOf(id-1)+1)*PAGE+dx,base);
    master.scale(Math.sign(w),1);
    master.drawImage(sheet,sx,0,sw,sheet.height,-Math.abs(w)/2,-h,Math.abs(w),h);
    master.restore();
  }
}

export async function cloudImage(key) {
  const img = await load('clouds_' + key);
  const out = surface(1600, Math.round(img.height * 1600 / img.width));
  out.imageSmoothingQuality = 'high';
  out.drawImage(img,0,0,out.canvas.width,out.canvas.height);
  return out.canvas.toDataURL('image/webp',.95);
}

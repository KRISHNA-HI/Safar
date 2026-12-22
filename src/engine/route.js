// Coordinates are fractions of the original illustrations. Water boundaries
// and lights stay attached to their painted banks and buildings.
export const terrain = [
  { horizon: .756, lights: [[.25,.79], [.44,.81], [.79,.79], [.86,.80]] },
  { horizon: .687, water: [.37,.69,.86], lights: [[.69,.71]] },
  { horizon: .768, lights: [[.30,.79], [.72,.87], [.90,.78]] },
  { horizon: .755, lights: [[.38,.78], [.68,.78]] },
  { horizon: .716 },
  { horizon: .748, lights: [[.27,.79], [.34,.79], [.69,.79], [.77,.80]] },
  { horizon: .708, water: [.23,.47,.79], lights: [[.73,.71]] },
  { horizon: .722, lights: [[.60,.75], [.71,.74]] },
  { horizon: .735, lights: [[.14,.78], [.47,.80], [.77,.81], [.92,.77]] },
  { horizon: .70, water: [.39,.49,.86], lights: [[.78,.77]] },
  { horizon: .69, water: [.35,.69,.87], lights: [[.70,.72]] },
  { horizon: .754, lights: [[.37,.77], [.71,.78]] },
  { horizon: .723, water: [.31,.66,.83], bridge: true },
  { horizon: .59, water: [.29,.71,.74], wide: true, lights: [[.31,.62], [.80,.64]] }
];

// One lap of the panorama. Page boundaries fall inside painted scenes,
// with half of each overlap on each side of the boundary.
export const LAP = [1,8,4,3,6,9,2,7,11,13,14,10,5,12].map(n => n-1);
export const PAGE = 2240;
export const HEIGHT = 896;
export const OVERLAP = 448;
export const GROUND = 332;

export function createRoute() {
  const tiles = [];
  return (position, pages, complete = true) => {
    const slot = Math.floor(position);
    while (tiles.length && tiles[0].slot < slot - 1) tiles.shift();
    // Keep visible artwork stable across slow loads. Look up the next page
    // by absolute distance so one missing file cannot reorder future laps.
    for (let n = slot; n <= slot+1; n++) {
      if (tiles.some(t => t.slot === n)) continue;
      let idx = LAP[n % LAP.length];
      if (!pages[idx]) {
        if (!complete && n > slot && position-slot < .41) break;
        idx = LAP.find(i => pages[i]);
        if (idx === undefined) break;
      }
      tiles.push({slot:n,idx});
    }
    return tiles;
  };
}

// The original truss artwork cuts two spans in half at the image edges.
// Keep the complete span between its piers. Carry the deck into both
// approaches, concealed behind trees sampled from the village illustration.
export function prepareBridge(src, village) {
  const c = document.createElement('canvas');
  const w = c.width = src.width, h = c.height = src.height;
  const ctx = c.getContext('2d');
  ctx.save();
  ctx.scale(w,h);
  ctx.beginPath();
  ctx.moveTo(0,.764);
  ctx.lineTo(.193,.764);
  ctx.lineTo(.262,.49);
  ctx.lineTo(.668,.49);
  ctx.lineTo(.744,.764);
  ctx.lineTo(1,.764);
  ctx.lineTo(1,1);
  ctx.lineTo(0,1);
  ctx.closePath();
  ctx.clip();
  ctx.drawImage(src,0,0,1,1);
  ctx.restore();
  if (village) {
    for (const right of [false,true]) {
      ctx.save();
      if (right) { ctx.translate(w,0); ctx.scale(-1,1); }
      const bank = document.createElement('canvas');
      bank.width = Math.ceil(w * (right ? .274 : .216));
      bank.height = h;
      const b = bank.getContext('2d');
      b.drawImage(village, 0,0,village.width*.239,village.height, 0, h*.02,bank.width,h*1.01);
      b.globalCompositeOperation = 'destination-in';
      const mask = b.createLinearGradient(0,0,bank.width,0);
      mask.addColorStop(.926,'black');
      mask.addColorStop(1,'transparent');
      b.fillStyle = mask;
      b.fillRect(0,0,bank.width,h);
      // Keep the foot of each pier and the canal in front of the trees.
      const shore = b.createLinearGradient(0, h*.87, 0, h*.924);
      shore.addColorStop(0, 'black');
      shore.addColorStop(1, 'transparent');
      b.fillStyle = shore;
      b.fillRect(0,0,bank.width,h);
      ctx.drawImage(bank,0,0);
      ctx.restore();
    }
  }
  return c;
}

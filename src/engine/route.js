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

// Follow the tracks through farmland, a station, foothills and river
// country. Each group can vary without scattering the crossings at random.
export function nextRoute(strips, random = Math.random) {
  const pair = (a, b) => random() < .5 ? [a,b] : [b,a];
  return [1, ...pair(8,4), 3,6,9, 2, ...pair(7,11), 13,14,10, 5,12]
    .map(n => n-1).filter(i => strips[i]);
}

export function createRoute() {
  let deck = [], cursor = 0;
  let initial = true;
  const tiles = [];
  return (position, strips, complete = true) => {
    const slot = Math.floor(position);
    // Reserve only the first village until the progressive downloads finish.
    // Never swap an illustration that has already reached the window.
    if (initial && strips[0]) {
      tiles.push({slot:cursor++,idx:0});
      initial = false;
    }
    if (!complete && position < .41 && tiles.length) return tiles;
    while (cursor < slot + 3) {
      if (!deck.length) {
        deck = nextRoute(strips);
        if (deck.length > 1 && deck[0] === tiles.at(-1)?.idx) deck.shift();
      }
      if (!deck.length) break;
      tiles.push({slot:cursor++, idx:deck.shift()});
    }
    while (tiles.length && tiles[0].slot < slot - 1) tiles.shift();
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
      mask.addColorStop(.84,'black');
      mask.addColorStop(1,'transparent');
      b.fillStyle = mask;
      b.fillRect(0,0,bank.width,h);
      // Keep the foot of each pier and the canal in front of the trees.
      const shore = b.createLinearGradient(0, h*.84, 0, h*.946);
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

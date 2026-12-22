import test from 'node:test';
import assert from 'node:assert/strict';
import { TRACKS, RADIO_STATIONS, tracksFor } from '../src/data/playlists.js';
import { createRadioEngine, makeQueue } from '../src/engine/radio.js';
import { SCENERY_MANIFEST } from '../src/engine/assets.js';
import { vergePatches } from '../src/engine/landscape.js';
import { createRoute, terrain } from '../src/engine/route.js';
import { createWindowEngine } from '../src/engine/window.js';
import { createWeatherEngine } from '../src/engine/weather.js';
import { getSkyPalette } from '../src/engine/sky.js';

test('the catalog contains unique recordings within the requested years', () => {
  assert.ok(TRACKS.length >= 128);
  assert.equal(new Set(TRACKS.map(t => t.title)).size, TRACKS.length);
  assert.equal(new Set(TRACKS.map(t => t.id)).size, TRACKS.length);
  for (const t of TRACKS) {
    assert.match(t.id,/^[\w-]{11}$/);
    assert.ok(Number.isInteger(t.year) && t.year >= 1950 && t.year <= 2015);
    assert.ok(t.title && t.film && t.artist);
  }
  assert.equal(new Set(TRACKS.map(t => Math.floor(t.year/10))).size, 7);
});

for (const station of RADIO_STATIONS) {
  test(station.label + ' plays a whole rotation and supports history', () => {
    const tracks = tracksFor(station);
    const queue = makeQueue(station);
    assert.equal(queue.current.id,station.first);
    const seen = new Set([queue.current]);
    for (let n=1;n<tracks.length;n++) seen.add(queue.next());
    assert.deepEqual(seen,new Set(tracks));
    for(let i=0;i<150;i++) {
      const prev = queue.current;
      const song = queue.next();
      assert.ok(tracks.includes(song));
      assert.notEqual(song,prev);
      assert.equal(queue.prev(),prev);
      assert.equal(queue.next(),song);
    }
  });
}

test('a slow API connection cannot start after the user cancels', async () => {
  let resolve;
  let state;
  const radio = createRadioEngine(()=>new Promise(r=>{resolve=r;}));
  radio.subscribe(s=>{state=s;});
  const connecting = radio.togglePlay();
  radio.togglePlay();
  resolve({});
  await connecting;
  assert.equal(state.open,false);
  assert.equal(state.loading,false);
  assert.equal(state.error,'');
});

test('the radio recovers from connection failure and keeps playing in the 1951-2015 pool', async () => {
  let state;
  const radio = createRadioEngine(async()=>{throw new Error('offline');});
  radio.subscribe(s=>{state=s;});
  await radio.togglePlay();
  assert.ok(state.error);
  radio.next();
  assert.ok(state.track.year >= 1951 && state.track.year <= 2015);
  assert.equal(state.error,'');
  radio.setVolume(0);
  radio.toggleMute();
  assert.ok(state.volume>0 && !state.muted);
});

test('late decoding preserves the village and the complete first route', () => {
  const next = createRoute();
  const strips = SCENERY_MANIFEST.map((_,i)=>i<3);
  assert.equal(terrain.length,strips.length);
  assert.equal(next(.18,strips,false).length,1);
  strips.fill(true);
  const seen = new Set();
  for(let slot=0;slot<14;slot++) {
    const active=next(slot+.25,strips);
    const tile=active.find(t=>t.slot===slot);
    seen.add(tile.idx);
    assert.equal(next(slot+.98,strips).find(t=>t.slot===slot),tile);
    if(slot===9) {
      assert.ok(terrain[tile.idx].bridge);
      assert.ok(terrain[active.find(t=>t.slot===slot+1).idx].wide);
    }
  }
  assert.equal(seen.size,14);
});

test('missing landscapes never leave an empty slot when another image is available', () => {
  const next = createRoute();
  assert.deepEqual(next(.18,[]),[]);
  const strips=Array(14).fill(false);
  strips[2]=true;
  for(let i=0;i<45;i++) assert.equal(next(i,strips).find(t=>t.slot===i).idx,2);
});

test('a second pointer cannot hijack a shutter drag', () => {
  const view=createWindowEngine();
  view.computeLayout(390,844);
  const {x,y,w,h}=view.getLayout().aperture;
  assert.ok(view.onPointerDown(x+w/2,y+10,1));
  assert.equal(view.onPointerDown(x+w/2,y+10,2),false);
  assert.equal(view.onPointerUp(2),false);
  view.onPointerMove(x+w/2,y+h,1);
  view.onPointerUp(1);
  for(let i=0;i<250;i++) view.update(1/60);
  assert.ok(Math.abs(view.getShutterState().position-1)<.01);
});

test('midnight is continuous and paused weather stays still',()=>{
  assert.deepEqual(getSkyPalette(0),getSkyPalette(24));
  const weather=createWeatherEngine(2);
  const layers=weather.getLayers();
  weather.update(0,2);
  assert.deepEqual(weather.getLayers(),layers);
});

test('foliage stays attached to the route, with clear gaps over water and stations', () => {
  const variants = new Set();
  for (let slot=0;slot<150;slot++) {
    for (const meta of SCENERY_MANIFEST) {
      const patches = vergePatches(slot,meta,42);
      assert.deepEqual(patches,vergePatches(slot,meta,42));
      if (meta.water || meta.noForegroundBushes) assert.equal(patches.length,0);
      for (const p of patches) {
        assert.ok(p.center>slot && p.center<slot+1 && p.height<.22);
        variants.add(p.variant);
      }
    }
  }
  assert.equal(variants.size,4);
});

test('blocked videos, end of song and pause use the same player',async()=>{
  let state,player;
  class FakePlayer {
    constructor(mount,{events}) { this.events=events; player=this; }
    getVideoData(){return {video_id:this.id};}
    loadVideoById(id){this.id=id;}
    cueVideoById(id){this.id=id;}
    getCurrentTime(){return 5;}
    getDuration(){return 240;}
    setVolume(){}
    unMute(){}
    pauseVideo(){}
  }
  const radio=createRadioEngine(async()=>({Player:FakePlayer}));
  radio.subscribe(s=>{state=s;});
  try {
    await radio.togglePlay();
    player.events.onReady({});
    const first=player.id;
    player.events.onError({data:150});
    assert.notEqual(player.id,first);
    const second=player.id;
    player.events.onStateChange({data:1});
    player.events.onStateChange({data:0});
    assert.notEqual(player.id,second);
    player.events.onStateChange({data:1});
    radio.togglePlay();
    assert.equal(state.playing,false);
  } finally { radio.close(); }
});

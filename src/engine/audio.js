// Reactive Web Audio atmosphere engine for Side Lower 2AM.
// Starts muted by default (autoplay safe). Automatically detects optional real loops in
// public/audio/{train,wind,rain}.mp3 via Vite import.meta.glob (zero 404 console errors when absent),
// seamlessly falling back to warm, non-harsh procedural Web Audio synthesis.

const OPTIONAL_MP3_FILES = import.meta.glob('/public/audio/{train,wind,rain}.mp3', {
  eager: true,
  query: '?url',
  import: 'default'
});

function getOptionalAudioUrl(name) {
  const key = `/public/audio/${name}.mp3`;
  if (OPTIONAL_MP3_FILES[key]) return OPTIONAL_MP3_FILES[key];
  return null;
}

function clamp(v, min, max) {
  return v < min ? min : v > max ? max : v;
}

// Create looping brown noise buffer (deep, warm, velvety — never harsh)
function createBrownNoiseBuffer(ctx, seconds = 4) {
  const length = Math.floor(ctx.sampleRate * seconds);
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  let last = 0;
  for (let i = 0; i < length; i++) {
    const white = Math.random() * 2 - 1;
    last = (last + 0.02 * white) / 1.02;
    data[i] = last * 2.8;
  }
  return buffer;
}

// Create looping pink noise buffer (balanced, natural wind/rain bed)
function createPinkNoiseBuffer(ctx, seconds = 4) {
  const length = Math.floor(ctx.sampleRate * seconds);
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
  for (let i = 0; i < length; i++) {
    const white = Math.random() * 2 - 1;
    b0 = 0.99886 * b0 + white * 0.0555179;
    b1 = 0.99332 * b1 + white * 0.0750759;
    b2 = 0.96900 * b2 + white * 0.1538520;
    b3 = 0.86650 * b3 + white * 0.3104856;
    b4 = 0.55000 * b4 + white * 0.5329522;
    b5 = -0.7616 * b5 - white * 0.0168980;
    data[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.045;
    b6 = white * 0.115926;
  }
  return buffer;
}

export function createAudioEngine() {
  let ctx = null;
  let masterGain = null;
  let exteriorFilter = null; // Shutter-driven BiquadFilterNode (open: 2400Hz -> closed: 240Hz)
  let exteriorGain = null;
  let rainGain = null;
  let windGain = null;
  let isEnabled = false;
  let isRainOn = false;
  let shutterPos = 0.09;
  let clackTimer = null;
  let clackStep = 0;
  let isBuilt = false;

  async function tryLoadBuffer(url) {
    if (!url || !ctx) return null;
    try {
      const res = await fetch(url);
      if (!res.ok) return null;
      const arr = await res.arrayBuffer();
      return await ctx.decodeAudioData(arr);
    } catch {
      return null;
    }
  }

  function playSoftThump(freqStart, freqEnd, dur, gainAmt, noiseAmt) {
    if (!ctx || !exteriorFilter || !isEnabled) return;
    const now = ctx.currentTime;

    // Warm low-end sleeper bogie thud
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freqStart, now);
    osc.frequency.exponentialRampToValueAtTime(freqEnd, now + dur);

    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(gainAmt, now + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, now + dur + 0.02);

    osc.connect(g);
    g.connect(exteriorFilter);
    osc.start(now);
    osc.stop(now + dur + 0.03);

    // Subtle soft metallic joint accent (filtered very gently)
    const clickOsc = ctx.createOscillator();
    const clickG = ctx.createGain();
    const clickFilter = ctx.createBiquadFilter();
    clickFilter.type = 'bandpass';
    clickFilter.frequency.value = 185 + Math.random() * 45;
    clickFilter.Q.value = 1.4;

    clickOsc.type = 'sine';
    clickOsc.frequency.setValueAtTime(175 + Math.random() * 25, now);
    clickOsc.frequency.exponentialRampToValueAtTime(80, now + 0.045);

    clickG.gain.setValueAtTime(0.0001, now);
    clickG.gain.linearRampToValueAtTime(noiseAmt, now + 0.004);
    clickG.gain.exponentialRampToValueAtTime(0.0001, now + 0.05);

    clickOsc.connect(clickFilter);
    clickFilter.connect(clickG);
    clickG.connect(exteriorFilter);
    clickOsc.start(now);
    clickOsc.stop(now + 0.06);
  }

  // Rhythmic Indian sleeper train track cadence: "dhak-dhak ... dhak-dhak"
  function startTrackClack() {
    stopTrackClack();
    const scheduleNext = () => {
      if (!isEnabled) return;
      const isSecondInPair = clackStep % 2 === 1;
      if (!isSecondInPair) {
        // First "dhak" of rail-joint pair
        playSoftThump(74, 38, 0.095, 0.16, 0.04);
        clackTimer = setTimeout(scheduleNext, 165 + Math.random() * 18);
      } else {
        // Second slightly softer "dhak"
        playSoftThump(66, 35, 0.09, 0.125, 0.03);
        const pairGap = clackStep % 4 === 3 ? 1120 + Math.random() * 90 : 780 + Math.random() * 65;
        clackTimer = setTimeout(scheduleNext, pairGap);
      }
      clackStep = (clackStep + 1) % 4;
    };
    clackTimer = setTimeout(scheduleNext, 260);
  }

  function stopTrackClack() {
    if (clackTimer) {
      clearTimeout(clackTimer);
      clackTimer = null;
    }
  }

  async function initGraph() {
    if (isBuilt) return;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;

    ctx = new AudioCtx();
    masterGain = ctx.createGain();
    masterGain.gain.value = 0.0001;
    masterGain.connect(ctx.destination);

    // Dynamic low-pass filter controlled smoothly by shutter position
    exteriorFilter = ctx.createBiquadFilter();
    exteriorFilter.type = 'lowpass';
    exteriorFilter.Q.value = 0.65;

    exteriorGain = ctx.createGain();
    exteriorGain.gain.value = 0.85;

    exteriorFilter.connect(exteriorGain);
    exteriorGain.connect(masterGain);

    windGain = ctx.createGain();
    windGain.gain.value = 0.34;
    windGain.connect(exteriorFilter);

    rainGain = ctx.createGain();
    rainGain.gain.value = isRainOn ? 0.38 : 0.0001;
    rainGain.connect(exteriorFilter);

    // Try optional real MP3 loops first (only fetched if present in public/audio/)
    const [trainBuf, windBuf, rainBuf] = await Promise.all([
      tryLoadBuffer(getOptionalAudioUrl('train')),
      tryLoadBuffer(getOptionalAudioUrl('wind')),
      tryLoadBuffer(getOptionalAudioUrl('rain'))
    ]);

    // Layer A: Train cabin rumble (+ optional train.mp3 loop)
    if (trainBuf) {
      const src = ctx.createBufferSource();
      src.buffer = trainBuf;
      src.loop = true;
      const g = ctx.createGain();
      g.gain.value = 0.45;
      src.connect(g);
      g.connect(masterGain);
      src.start();
    } else {
      const brown = createBrownNoiseBuffer(ctx, 4.5);
      const rumbleSrc = ctx.createBufferSource();
      rumbleSrc.buffer = brown;
      rumbleSrc.loop = true;

      const rumbleFilter = ctx.createBiquadFilter();
      rumbleFilter.type = 'lowpass';
      rumbleFilter.frequency.value = 96;
      rumbleFilter.Q.value = 0.7;

      const rumbleGain = ctx.createGain();
      rumbleGain.gain.value = 0.56;

      rumbleSrc.connect(rumbleFilter);
      rumbleFilter.connect(rumbleGain);
      rumbleGain.connect(masterGain);
      rumbleSrc.start();
    }

    // Layer B: Rushing night wind outside the window (+ subtle breathing modulation)
    if (windBuf) {
      const src = ctx.createBufferSource();
      src.buffer = windBuf;
      src.loop = true;
      src.connect(windGain);
      src.start();
    } else {
      const pink = createPinkNoiseBuffer(ctx, 5);
      const windSrc = ctx.createBufferSource();
      windSrc.buffer = pink;
      windSrc.loop = true;

      const windBand = ctx.createBiquadFilter();
      windBand.type = 'bandpass';
      windBand.frequency.value = 340;
      windBand.Q.value = 0.55;

      // Very gentle slow swell mimicking wind gusts past the open sleeper window
      const lfo = ctx.createOscillator();
      const lfoGain = ctx.createGain();
      lfo.type = 'sine';
      lfo.frequency.value = 0.16;
      lfoGain.gain.value = 85;
      lfo.connect(lfoGain);
      lfoGain.connect(windBand.frequency);
      lfo.start();

      windSrc.connect(windBand);
      windBand.connect(windGain);
      windSrc.start();
    }

    // Layer C: Soft steady rain layer (faded in smoothly when Rain mode is enabled)
    if (rainBuf) {
      const src = ctx.createBufferSource();
      src.buffer = rainBuf;
      src.loop = true;
      src.connect(rainGain);
      src.start();
    } else {
      const pinkRain = createPinkNoiseBuffer(ctx, 4.2);
      const rainSrc = ctx.createBufferSource();
      rainSrc.buffer = pinkRain;
      rainSrc.loop = true;

      const rainHi = ctx.createBiquadFilter();
      rainHi.type = 'lowpass';
      rainHi.frequency.value = 1850;
      rainHi.Q.value = 0.4;

      const rainLo = ctx.createBiquadFilter();
      rainLo.type = 'highpass';
      rainLo.frequency.value = 280;

      rainSrc.connect(rainLo);
      rainLo.connect(rainHi);
      rainHi.connect(rainGain);
      rainSrc.start();
    }

    isBuilt = true;
    applyShutterFilter(shutterPos, true);
  }

  function applyShutterFilter(pos, immediate = false) {
    shutterPos = clamp(pos, 0, 1);
    if (!ctx || !exteriorFilter || !exteriorGain) return;

    // Smooth exponential sweep: wide open 2400Hz -> shut tight 240Hz warm hum
    const cutoff = 2400 * Math.pow(240 / 2400, shutterPos);
    const vol = 1.0 - shutterPos * 0.56;
    const now = ctx.currentTime;

    if (immediate) {
      exteriorFilter.frequency.setValueAtTime(cutoff, now);
      exteriorGain.gain.setValueAtTime(vol, now);
    } else {
      exteriorFilter.frequency.setTargetAtTime(cutoff, now, 0.06);
      exteriorGain.gain.setTargetAtTime(vol, now, 0.06);
    }
  }

  async function toggle() {
    if (!isEnabled) {
      await initGraph();
      if (!ctx) return false;
      if (ctx.state === 'suspended') {
        await ctx.resume();
      }
      isEnabled = true;
      const now = ctx.currentTime;
      masterGain.gain.cancelScheduledValues(now);
      masterGain.gain.setValueAtTime(Math.max(0.0001, masterGain.gain.value), now);
      masterGain.gain.linearRampToValueAtTime(0.68, now + 0.65);
      applyShutterFilter(shutterPos, false);
      setRain(isRainOn);
      startTrackClack();
    } else {
      isEnabled = false;
      stopTrackClack();
      if (ctx && masterGain) {
        const now = ctx.currentTime;
        masterGain.gain.cancelScheduledValues(now);
        masterGain.gain.setValueAtTime(Math.max(0.0001, masterGain.gain.value), now);
        masterGain.gain.linearRampToValueAtTime(0.0001, now + 0.4);
      }
    }
    return isEnabled;
  }

  function setRain(enabled) {
    isRainOn = Boolean(enabled);
    if (!ctx || !rainGain) return;
    const now = ctx.currentTime;
    const target = isRainOn ? 0.42 : 0.0001;
    rainGain.gain.cancelScheduledValues(now);
    rainGain.gain.setTargetAtTime(target, now, 0.18);
  }

  // Tactile mechanical click for the painted Indian sleeper wall switch
  function playSwitchClick() {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;

    const targetCtx = ctx || new AudioCtx();
    if (targetCtx.state === 'suspended') {
      targetCtx.resume().catch(() => {});
    }

    const now = targetCtx.currentTime;
    const osc = targetCtx.createOscillator();
    const g = targetCtx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(1180, now);
    osc.frequency.exponentialRampToValueAtTime(240, now + 0.022);

    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(0.11, now + 0.002);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.028);

    osc.connect(g);
    g.connect(targetCtx.destination);
    osc.start(now);
    osc.stop(now + 0.035);
  }

  function updateShutter(pos) {
    applyShutterFilter(pos, false);
  }

  function destroy() {
    stopTrackClack();
    if (ctx) {
      ctx.close().catch(() => {});
      ctx = null;
    }
  }

  return {
    toggle,
    setRain,
    updateShutter,
    playSwitchClick,
    isEnabled: () => isEnabled,
    destroy
  };
}

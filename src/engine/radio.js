import { RADIO_STATIONS, tracksFor } from '../data/playlists.js';

const STORAGE_PREFIX = 'sideLower2am.radio.';
const HOST_ID = 'yt-radio-hidden-host';
const MOUNT_ID = 'yt-radio-player';
const MAX_CONSECUTIVE_ERRORS = 12;
const WATCHDOG_MS = 12000;
const PROGRESS_MS = 500;
const SKIPPABLE_CODES = new Set([2, 5, 100, 101, 150]);

function read(key) {
  try { return localStorage.getItem(STORAGE_PREFIX + key); } catch { return null; }
}
function save(key, value) {
  try { localStorage.setItem(STORAGE_PREFIX + key, String(value)); } catch { /* Private browsing */ }
}

let ytApiPromise = null;

// Loads the official YouTube IFrame Player API directly inside the main page
// so audio plays seamlessly with zero video popup or separate browser tab.
function loadYouTubeAPI() {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return Promise.reject(new Error('No browser window'));
  }
  if (window.YT && typeof window.YT.Player === 'function') {
    return Promise.resolve(window.YT);
  }
  if (ytApiPromise) return ytApiPromise;

  ytApiPromise = new Promise((resolve, reject) => {
    const prevReady = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => {
      if (typeof prevReady === 'function') {
        try { prevReady(); } catch { /* Ignore unrelated host callback errors */ }
      }
      resolve(window.YT);
    };

    const existing = document.querySelector('script[src*="youtube.com/iframe_api"]');
    if (!existing) {
      const script = document.createElement('script');
      script.src = 'https://www.youtube.com/iframe_api';
      script.async = true;
      script.onerror = () => {
        ytApiPromise = null;
        reject(new Error('YouTube unavailable'));
      };
      document.head.append(script);
    }
  });

  return ytApiPromise;
}

function mountHiddenPlayer() {
  if (typeof document === 'undefined') return null;
  let host = document.getElementById(HOST_ID);
  if (!host) {
    host = document.createElement('div');
    host.id = HOST_ID;
    host.setAttribute('aria-hidden', 'true');
    // Off-screen 1x1 container (never display: none) so audio plays reliably
    // across desktop and mobile without showing any video player or popup.
    host.style.cssText =
      'width:1px;height:1px;position:fixed;left:-9999px;top:0;opacity:0;pointer-events:none;overflow:hidden;';
    document.body.append(host);
  }
  let mount = document.getElementById(MOUNT_ID);
  if (!mount) {
    mount = document.createElement('div');
    mount.id = MOUNT_ID;
    host.append(mount);
  }
  return mount;
}

function removeHiddenPlayer() {
  if (typeof document === 'undefined') return;
  const host = document.getElementById(HOST_ID);
  if (host) host.remove();
}

export function makeQueue(station, random = Math.random) {
  const tracks = tracksFor(station);
  const first = tracks.find(t => t.id === station.first) || tracks[0];
  const history = [first];
  let index = 0;
  let pending = tracks.filter(t => t !== first);
  function pick() {
    if (!pending.length) pending = tracks.slice();
    const allowed = pending.filter(t => t !== history[index]);
    const track = allowed[Math.floor(random() * allowed.length)] || first;
    pending.splice(pending.indexOf(track), 1);
    return track;
  }
  return {
    get current() { return history[index]; },
    next() {
      if (index === history.length - 1) history.push(pick());
      if (history.length > 200) { history.shift(); index--; }
      return history[++index];
    },
    prev() {
      if (!index) { history.unshift(pick()); index++; if (history.length > 200) history.pop(); }
      return history[--index];
    }
  };
}

export function createRadioEngine(api) {
  const station = RADIO_STATIONS.find(s => s.id === read('station')) || RADIO_STATIONS[0];
  let queue = makeQueue(station);

  const rawVolume = read('volume');
  const stored = rawVolume !== null && rawVolume !== '' ? Number(rawVolume) : NaN;
  const volume = Number.isFinite(stored) && stored >= 0 && stored <= 100 ? Math.round(stored) : 55;

  const state = {
    station,
    track: queue.current,
    volume,
    muted: !volume,
    playing: false,
    loading: false,
    error: '',
    current: 0,
    duration: 0,
    open: false
  };

  const listeners = new Set();
  const blockedIds = new Set();
  let consecutiveErrors = 0;
  let activeId = null;
  let player = null;
  let ready = false;
  let wanted = false;
  let generation = 0;
  let watchdog = null;
  let progress = null;
  let lastVolume = volume || 55;

  // Pre-warm the YouTube IFrame API quietly in the background in real browsers
  // so clicking Play starts immediately inside the user's gesture context.
  if (!api && typeof window !== 'undefined' && typeof document !== 'undefined') {
    loadYouTubeAPI().catch(() => { /* Handled cleanly when the user clicks Play */ });
  }

  function emit() {
    for (const cb of listeners) cb(state);
  }

  function stopTimer() {
    clearTimeout(watchdog);
    clearInterval(progress);
    watchdog = null;
    progress = null;
  }

  function close(error = '') {
    generation++;
    stopTimer();
    wanted = ready = state.open = state.loading = state.playing = false;
    state.error = error;
    state.current = state.duration = 0;
    activeId = null;
    if (player) {
      try { player.destroy?.(); } catch { /* Ignore teardown issues */ }
      player = null;
    }
    if (!api) removeHiddenPlayer();
    emit();
  }

  function syncAudio() {
    if (!ready || !player) return;
    try {
      player.setVolume(state.volume);
      if (state.muted) player.mute();
      else player.unMute();
    } catch { /* Ignore transient iframe command errors */ }
  }

  function readTime() {
    if (!ready || !player) return;
    try {
      const cur = player.getCurrentTime?.();
      const dur = player.getDuration?.();
      if (Number.isFinite(cur) && cur >= 0) state.current = cur;
      if (Number.isFinite(dur) && dur >= 0) state.duration = dur;
    } catch { /* Ignore transient iframe reads */ }
    emit();
  }

  function handleTrackFailure(isFatalCode = false) {
    stopTimer();
    if (!wanted) return;

    if (state.track?.id) {
      blockedIds.add(state.track.id);
    }
    consecutiveErrors++;

    if (isFatalCode || consecutiveErrors >= MAX_CONSECUTIVE_ERRORS) {
      close('YouTube unavailable. Retry or choose another song.');
      return;
    }

    move(1);
  }

  function arm() {
    stopTimer();
    state.loading = true;
    state.playing = false;
    const expectedId = state.track.id;
    watchdog = setTimeout(() => {
      if (!wanted || state.playing || state.track.id !== expectedId) return;
      handleTrackFailure(false);
    }, WATCHDOG_MS);
    emit();
  }

  function pause(message = '') {
    stopTimer();
    wanted = state.playing = state.loading = false;
    state.error = message;
    emit();
  }

  function onState(code) {
    if (!player) return;
    const actual = player.getVideoData?.()?.video_id;
    if (actual && actual !== state.track.id) {
      if (code === 1 && !state.loading) {
        // Keep playback strictly locked to the curated 1950-2015 catalog.
        player.loadVideoById(state.track.id);
      }
      return;
    }
    if (code === 1) {
      activeId = state.track.id;
      stopTimer();
      state.error = '';
      state.loading = false;
      wanted = state.playing = true;
      consecutiveErrors = 0;
      readTime();
      progress = setInterval(readTime, PROGRESS_MS);
    } else if (code === 0 && wanted && activeId === state.track.id) {
      consecutiveErrors = 0;
      move(1);
    } else if (code === 2 && !state.loading) {
      pause();
    } else if (code === 3 && wanted) {
      arm();
    }
  }

  function onError(code) {
    if (!wanted || !player) return;
    const actual = player.getVideoData?.()?.video_id;
    if (actual && actual !== state.track.id) return;
    handleTrackFailure(!SKIPPABLE_CODES.has(code));
  }

  async function play() {
    wanted = true;
    state.error = '';
    consecutiveErrors = 0;
    arm();

    if (ready && player) {
      syncAudio();
      try {
        if (activeId === state.track.id) player.playVideo();
        else player.loadVideoById(state.track.id);
      } catch {
        handleTrackFailure(false);
      }
      return;
    }

    const token = ++generation;
    try {
      const yt = await (api ? api() : loadYouTubeAPI());
      if (token !== generation || !wanted) return;

      const mount = api ? undefined : mountHiddenPlayer();
      state.open = true;
      emit();

      const origin = globalThis.location?.origin;
      const playerVars = {
        autoplay: 0,
        controls: 0,
        disablekb: 1,
        fs: 0,
        modestbranding: 1,
        playsinline: 1,
        rel: 0
      };
      if (origin && origin !== 'null') playerVars.origin = origin;

      const guard = fn => event => {
        if (token === generation) fn(event?.data);
      };

      player = new yt.Player(mount, {
        width: '1',
        height: '1',
        videoId: state.track.id,
        playerVars,
        events: {
          onReady: guard(() => {
            ready = true;
            syncAudio();
            emit();
            if (wanted) player.loadVideoById(state.track.id);
          }),
          onStateChange: guard(onState),
          onAutoplayBlocked: guard(() => pause('Press play again to start audio.')),
          onError: guard(onError)
        }
      });
    } catch {
      if (token === generation) close('Can’t reach YouTube. Press play to retry.');
    }
  }

  function move(dir) {
    activeId = null;
    state.track = dir < 0 ? queue.prev() : dir > 0 ? queue.next() : queue.current;

    // Skip recordings already known to be unembeddable/broken in this session.
    const maxScan = Math.max(1, tracksFor(state.station).length);
    for (let n = 0; blockedIds.has(state.track.id) && n < maxScan; n++) {
      state.track = dir < 0 ? queue.prev() : queue.next();
    }

    state.current = state.duration = 0;
    state.error = '';

    if (ready && player && wanted) {
      arm();
      player.loadVideoById(state.track.id);
    } else if (ready && player) {
      player.cueVideoById(state.track.id);
    }
    emit();
  }

  function setVolume(v) {
    if (!Number.isFinite(v)) return;
    state.volume = Math.max(0, Math.min(100, Math.round(v)));
    state.muted = !state.volume;
    if (state.volume) lastVolume = state.volume;
    save('volume', state.volume);
    syncAudio();
    emit();
  }

  return {
    subscribe(cb) {
      listeners.add(cb);
      cb(state);
      return () => listeners.delete(cb);
    },
    close,
    next() {
      consecutiveErrors = 0;
      move(1);
    },
    prev() {
      consecutiveErrors = 0;
      move(-1);
    },
    togglePlay() {
      if (!wanted) {
        consecutiveErrors = 0;
        return play();
      }
      if (!ready || !player) return close();
      pause();
      try { player.pauseVideo(); } catch { /* Ignore pause failure */ }
    },
    setVolume,
    toggleMute() {
      if (!state.volume) return setVolume(lastVolume);
      state.muted = !state.muted;
      syncAudio();
      emit();
    },
    seek(t) {
      if (!ready || !player || !state.duration || !Number.isFinite(t)) return;
      try {
        player.seekTo(Math.min(state.duration, Math.max(0, t)), true);
      } catch { /* Ignore transient seek failure */ }
      readTime();
    },
    selectStation(id) {
      const next = RADIO_STATIONS.find(s => s.id === id);
      if (!next || next === state.station) return;
      state.station = next;
      save('station', id);
      consecutiveErrors = 0;
      queue = makeQueue(next);
      move(0);
    }
  };
}

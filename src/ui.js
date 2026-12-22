import { RADIO_STATIONS } from './data/playlists.js';

const SPEED_ICON = `<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><polygon points="5 5 13 12 5 19"/><polygon points="12 5 20 12 12 19"/></svg>`;
const PAUSE_ICON = `<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><rect x="6" y="5" width="4" height="14" rx="1"/><rect x="14" y="5" width="4" height="14" rx="1"/></svg>`;
const PLAY_ICON = `<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><polygon points="7 5 19 12 7 19"/></svg>`;
const PREV_ICON = `<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><rect x="5" y="6" width="2.5" height="12" rx="0.8"/><polygon points="19 6 9 12 19 18"/></svg>`;
const NEXT_ICON = `<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><polygon points="5 6 15 12 5 18"/><rect x="16.5" y="6" width="2.5" height="12" rx="0.8"/></svg>`;
const VOL_ON_ICON = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" fill="currentColor" stroke="none"/><path d="M15.5 8.5a5 5 0 0 1 0 7"/><path d="M18.8 5.8a9 9 0 0 1 0 12.4"/></svg>`;
const VOL_MUTE_ICON = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" fill="currentColor" stroke="none"/><line x1="22" y1="9" x2="16" y2="15"/><line x1="16" y1="9" x2="22" y2="15"/></svg>`;

function isEditableTarget(el) {
  if (!el) return false;
  const tag = el.tagName;
  return (
    tag === 'INPUT' ||
    tag === 'TEXTAREA' ||
    tag === 'SELECT' ||
    Boolean(el.isContentEditable)
  );
}

const icon = path => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${path}"/></svg>`;
const moon = icon('M20.8 14A9 9 0 0 1 10 3.2 9 9 0 1 0 20.8 14Z M17 3v5m-2.5-2.5h5');
const sun = icon('M16.5 12a4.5 4.5 0 1 1-9 0 4.5 4.5 0 0 1 9 0 M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5');
const expand = icon('M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6');
const shrink = icon('M3 9h6V3m6 0v6h6m0 6h-6v6m-6 0v-6H3');
const chevron = icon('m6 15 6-6 6 6');
const button = (id,label,svg) => `<button id="${id}" aria-label="${label}" title="${label}">${svg}</button>`;
const pad = n => String(n).padStart(2,'0');
const duration = n => Math.floor(n / 60) + ':' + pad(Math.floor(n % 60));

export function createUI(root, handlers) {
  root.innerHTML = `
    <div class="tools">
      ${button('full','Full screen (F)',expand)}
    </div>
    <div class="hint">Pull down the shutter ${icon('M12 4v16m-6-6 6 6 6-6')}</div>
    <div class="dock">
      <section class="record" aria-label="Hindi film radio">
        <div class="vinyl" aria-hidden="true"><i></i></div>
        <div class="info">
          <div aria-live="polite"><div id="song"></div><div id="credit"></div></div>
        </div>
      </section>
      <section class="audio" aria-label="Playback">
        <div class="transport">
          ${button('prev','Previous song (←)',PREV_ICON)}
          ${button('play','Play radio (Space)',PLAY_ICON)}
          ${button('next','Next song (→)',NEXT_ICON)}
        </div>
      </section>
      <section class="clock" aria-label="Journey time">
        <button id="clock" aria-label="Choose time of day" title="Choose time of day" aria-expanded="false" aria-controls="times">
          <span id="phase"></span><time></time><small id="period"></small>
        </button>
        <div class="menu" id="times" hidden>
          ${[[2,'Night'],[6.25,'Sunrise'],[11,'Day'],[18.25,'Sunset']].map(([hour,label]) => `<button data-hour="${hour}">${label}<small>${pad(Math.floor(hour))}:${pad(hour%1*60)}</small></button>`).join('')}
        </div>
        ${button('pause','Pause time',PAUSE_ICON)}
        ${button('speed','Speed up time',SPEED_ICON)}
      </section>
      <div id="status" role="status" hidden></div>
    </div>`;
  const $ = selector => root.querySelector(selector);
  const actions = {
    play: handlers.onRadioPlayPause, prev: handlers.onRadioPrev, next: handlers.onRadioNext,
    pause: handlers.onToggleTimePause, speed: handlers.onToggleSpeedUp,
    full: async () => {
      try {
        if (document.fullscreenElement) await document.exitFullscreen();
        else await document.documentElement.requestFullscreen();
      } catch { $('#full').hidden = true; }
    }
  };
  for (const [id,doAction] of Object.entries(actions)) $('#'+id).onclick = doAction;
  $('#full').hidden = !document.fullscreenEnabled;
  document.addEventListener('fullscreenchange', () => {
    setButton($('#full'),document.fullscreenElement ? 'Exit full screen (F)' : 'Full screen (F)',document.fullscreenElement ? shrink : expand);
  });
  function setButton(el,label,graphic) {
    if (el.title === label) return;
    el.title = label;
    el.setAttribute('aria-label',label);
    el.innerHTML = graphic;
  }
  const menus = [[$('#clock'),$('#times')]];
  function dismiss(focus = false) {
    for (const [btn,menu] of menus) {
      if (focus && !menu.hidden) btn.focus();
      menu.hidden = true;
      btn.setAttribute('aria-expanded','false');
    }
  }
  for (const [btn,menu] of menus) {
    btn.onclick = () => {
      const open = menu.hidden;
      dismiss();
      if (open) {
        menu.hidden = false;
        btn.setAttribute('aria-expanded','true');
        menu.querySelector('[aria-pressed=true], button')?.focus();
      }
    };
    menu.onclick = e => {
      const item = e.target.closest('button');
      if (!item) return;
      if (item.dataset.station) handlers.onSelectStation(item.dataset.station);
      else handlers.onTime(Number(item.dataset.hour));
      dismiss(true);
    };
  }
  document.addEventListener('pointerdown',e=>{
    if (!e.target.closest('.menu,#station,#clock')) dismiss();
  });
  document.addEventListener('keydown',e=>{
    if(e.key==='Escape') return dismiss(true);
    if (e.altKey || e.metaKey || e.ctrlKey || e.repeat || isEditableTarget(e.target)) return;
    if(e.code==='Space' && e.target.closest('button')?.matches(':focus-visible')) return;
    const action = {' ':actions.play, n:actions.next, arrowright:actions.next, arrowleft:actions.prev,
      m:handlers.onRadioToggleMute,l:handlers.onLamp,f:actions.full}[e.key.toLowerCase()];
    if(action) { e.preventDefault(); action(); }
  });

  let lastMinute, lastTrack, lastStation, lastControls;
  function update({hour,isTimePaused,speedMode}) {
    const minute = Math.floor(hour*60);
    if (minute !== lastMinute) {
      lastMinute = minute;
      $('time').textContent = pad(Math.floor(hour)%12 || 12)+':'+pad(minute%60);
      $('#period').textContent = hour < 12 ? 'AM' : 'PM';
      $('#phase').innerHTML = hour >= 6 && hour < 18.5 ? sun : moon;
    }
    const controls = (isTimePaused?1:0) + (speedMode==='fast'?2:0);
    if (controls === lastControls) return;
    lastControls = controls;
    setButton($('#pause'),isTimePaused?'Resume time':'Pause time',isTimePaused?PLAY_ICON:PAUSE_ICON);
    $('#pause').setAttribute('aria-pressed',isTimePaused);
    $('#speed').setAttribute('aria-pressed',speedMode==='fast');
    setButton($('#speed'),speedMode==='fast'?'Normal speed · 15 min per day':'Speed up · 2 min per day',SPEED_ICON);
  }
  function updateRadio(s) {
    if (s.track !== lastTrack || s.station !== lastStation) {
      lastStation = s.station;
      lastTrack = s.track;
      $('#song').textContent = s.track.title;
      $('#credit').textContent = s.track.artist+'  ·  '+s.track.year;
      $('.info').title = s.track.title+' — '+s.track.film+' ('+s.track.year+') · '+s.track.artist;
    }
    setButton($('#play'),s.loading?'Cancel loading':s.playing?'Pause radio (Space)':s.open?'Resume radio (Space)':'Play radio (Space)',s.loading?'<i class="spinner"></i>':s.playing?PAUSE_ICON:PLAY_ICON);
    $('.vinyl').classList.toggle('playing',s.playing);
    $('#status').hidden = !s.error;
    $('#status').textContent = s.error;
  }
  return { update, updateRadio, hideShutterHint() { $('.hint').hidden = true; } };
}

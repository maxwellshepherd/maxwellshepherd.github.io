import { attachAudio } from './audio.js';
import { attachTour } from './tour.js';
import { CarolinaSurf, THREE } from './house.js';
import { attachControls } from './controls.js';
import { attachTouch } from './touch.js';
const $ = q => document.querySelector(q), $$ = q => [...document.querySelectorAll(q)];
const Q = new URLSearchParams(location.search), touch = matchMedia('(pointer:coarse)').matches, canvas = $('#view');
function guessQuality() { // phones and data-saver get the light version; integrated graphics the middle one
  if (touch || navigator.connection?.saveData) return 'low'; const g = document.createElement('canvas').getContext('webgl2'); if (!g) return 'low'; const e = g.getExtension('WEBGL_debug_renderer_info'), n = String(g.getParameter(e ? e.UNMASKED_RENDERER_WEBGL : g.RENDERER)); g.getExtension('WEBGL_lose_context')?.loseContext(); return /Intel|UHD|Iris|SwiftShader|llvmpipe|Mali|Adreno|Radeon\(TM\) Graphics/i.test(n) ? 'medium' : 'high'; }
const chosen = Q.get('quality') || localStorage.getItem('cs-quality') || 'auto', auto = !/^(low|medium|high)$/.test(chosen), quality = auto ? guessQuality() : chosen;
$('#quality').value = auto ? 'auto' : chosen;
// Automatic starts light where the light version was guessed, and adds sharpness and effects while the frame rate holds. If the browser gave up last time (out of memory), it stops one step earlier for a week
const climb = auto && quality === 'low', store = (k, v) => { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch {} }, read = k => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } };
let lost = false; { const died = read('cs-level'); if (died > 0) store('cs-top', JSON.stringify([died - 1, Date.now() + 6048e5])); store('cs-level'); } const top_ = read('cs-top'), climbMax = top_?.[1] > Date.now() ? top_[0] : Infinity;
const FLOORS = ['Ground floor', 'First floor', 'Second floor', 'Third floor'];
let house;
try {
  house = await CarolinaSurf.create({ canvas, quality, time: Q.get('time') || 'day', adaptive: !Q.has('noui'), climb, climbMax, onProgress: (p, l) => { $('#prog i').style.width = (p * 100).toFixed(1) + '%'; $('#msg').textContent = p < 1 ? l : ''; } });
} catch (e) {
  console.error(e); const gl2 = document.createElement('canvas').getContext('webgl2'); $('#prog').hidden = true; $('#msg').textContent = location.protocol === 'file:' ? 'Open this page through a small web server: run start_viewer.bat (Windows) or serve.py, then use the address it prints.' : gl2 ? `The house files did not load (${e.message}). Check your connection and reload.` : 'This browser has 3D graphics (WebGL 2) turned off or does not support it. Try a current version of Chrome, Edge, Firefox or Safari.'; throw e;
}
window.house = house; window.THREE = THREE;
if (Q.get('room')) house.teleport(Q.get('room')); if (Q.get('pos')) { const [x, y, z, yaw = 0, pitch = 0] = Q.get('pos').split(',').map(Number); house.teleport({ position: [x, y, z], yaw, pitch }); }
if (Q.get('mode')) house.setMode(Q.get('mode'));
addEventListener('resize', () => house.resize());
if (house.detail && $('#qnow')) { const note = () => { if (climb && !lost) store('cs-level', document.hidden || house.level < 1 ? null : house.level); }, show = () => { const d = house.detail, n = v => +v.toFixed(2), fx = [d.shadows && 'contact shadows', d.glow && 'glow', d.reflections && 'floor reflections'].filter(Boolean); $('#qnow').textContent = `Drawing now at ${n(d.ratio)}x (screen ${n(d.screen)}x)${fx.length ? ', with ' + fx.join(', ') : ''}`; note(); };
  house.addEventListener('detail', show); show(); document.addEventListener('visibilitychange', note); addEventListener('pagehide', () => { if (!lost) store('cs-level'); }); }
house.addEventListener('contextlost', () => { lost = true; if (confirm('The graphics driver stopped the 3D view. Reload it?')) location.reload(); });

// ---------------------------------------------------------------- start
let started = false; const uncover = () => { const i = $('#intro'); if (i) { i.classList.add('out'); setTimeout(() => i.remove(), 1100); } };
function begin() { if (started) return; started = true; uncover(); for (const i of ['#bar', '#place']) $(i).hidden = false; $('#map').hidden = small(); $('#touch').classList.add('go'); canvas.focus(); sync(); }
const small = () => document.body.classList.contains('touch') || Math.min(innerWidth, innerHeight) < 560;
// the loading screen fades between two still pictures (assets/poster.jpg, poster_in.jpg); when everything is ready it clears and the visitor stands outside, at the street
function arrive() { begin(); if (!document.body.classList.contains('touch')) { $('#tip').hidden = false; const off = () => { $('#tip').hidden = true; removeEventListener('pointerdown', off); }; addEventListener('pointerdown', off); setTimeout(off, 9000); } }
queueMicrotask(Q.has('nointro') || Q.get('room') || Q.get('pos') || Q.get('mode') ? begin : arrive); if (Q.has('noui')) { document.head.insertAdjacentHTML('beforeend', '<style>body>*:not(#view){display:none!important}</style>'); }
house.start();
if (!Q.has('nostream')) house.streamFull(navigator.connection?.saveData ? { lighting: false } : {});

// ---------------------------------------------------------------- controls & hints
let hintT = 0; const hint = $('#hint');
const controls = window.controls = attachControls(house, { onAction: () => { hintT = 0; }, onLock: l => { $('#cross').hidden = !l; if (l) $('#tip').hidden = true; if (!l) hint.hidden = true; } });
const touchUI = window.touchUI = attachTouch(house, controls, { root: $('#touch'), start: touch, onChange: v => { document.body.classList.toggle('touch', v); $('#cross').hidden = !v && !controls.locked; if (v) hint.hidden = true; } }); controls.touch = touchUI;
const tour = window.tour = attachTour(house, controls, { onChange: v => { const b = $('#tourBtn'); b.textContent = v ? 'Stop tour' : 'Tour'; b.setAttribute('aria-pressed', v); document.body.classList.toggle('touring', v); panel(null); menu(false); sync(); if (v) { const t = $('#tip'), said = t.dataset.said ||= t.textContent; t.textContent = small() ? 'Tap the picture to stop and look around' : 'Click or press a walking key to stop and look around'; t.hidden = false; clearTimeout(tourTip); tourTip = setTimeout(() => { t.hidden = true; t.textContent = said; }, 6000); } else { clearTimeout(tourTip); $('#tip').hidden = true; if ($('#tip').dataset.said) $('#tip').textContent = $('#tip').dataset.said; canvas.focus(); } } }); let tourTip = 0;
$('#tourBtn').onclick = () => { $('#tourBtn').blur(); tour.toggle()?.catch?.(e => { console.error(e); const t = $('#tip'); t.dataset.said ||= t.textContent; t.textContent = 'The tour did not load. Check your connection and try again.'; t.hidden = false; setTimeout(() => { t.hidden = true; t.textContent = t.dataset.said; }, 6000); }); };
const lock = () => controls.lock(), locked = () => controls.locked;
addEventListener('keydown', e => { if (!started || e.repeat || e.ctrlKey || e.metaKey || /INPUT|SELECT/.test(e.target.tagName)) return; if (e.code === 'KeyM') plan(); if (e.code === 'KeyR') { e.preventDefault(); panel('#rooms'); } if (e.code === 'Escape') panel(null); });
house.onUpdate(dt => {
  if ((hintT -= dt) < 0) { hintT = .16; const a = locked() ? house.interaction() : null; hint.hidden = !a; if (a) hint.textContent = a.label; $('#lift').hidden = !(house.mode !== 'orbit' && house.inElevator()); if (!$('#lift').hidden) $$('#lift button').forEach(b => b.setAttribute('aria-pressed', +b.dataset.lift === (house.elevator.moving ? house.elevator.dest : house.elevator.floor))); if (!$('#map').hidden) drawMap(); }
});

// ---------------------------------------------------------------- panels
function sync() { $$('#modes button').forEach(b => b.setAttribute('aria-pressed', b.dataset.mode === house.mode && !tour.active)); $$('#times button').forEach(b => b.setAttribute('aria-pressed', b.dataset.time === house.time)); $('#slice').hidden = house.mode !== 'orbit'; $('#map').classList.toggle('off', house.mode === 'orbit'); $$('#slice button').forEach(b => b.setAttribute('aria-pressed', b.dataset.cut === (house.cutaway ?? '') + '')); $('#cross').hidden = house.mode === 'orbit' || !(touchUI.visible || controls.locked); if (house.mode === 'orbit') { $('#roomName').textContent = 'Dollhouse view'; $('#floorName').textContent = ''; hint.hidden = true; controls.unlock(); } else place(house.room); }
function place(r) { const R = house.rooms[r]; $('#roomName').textContent = R ? R.label : 'Outside'; $('#floorName').textContent = R ? FLOORS[R.floor] : ''; $$('#list button').forEach(b => b.setAttribute('aria-current', b.dataset.go === r)); }
house.addEventListener('roomchange', e => house.mode !== 'orbit' && place(e.room)); house.addEventListener('modechange', sync); house.addEventListener('timechange', sync);
$$('#modes button').forEach(b => b.onclick = () => { tour.stop(); house.setMode(b.dataset.mode); if (b.dataset.mode !== 'orbit') canvas.focus(); }); $$('#times button').forEach(b => b.onclick = () => house.setTime(b.dataset.time)); $$('#slice button').forEach(b => b.onclick = () => { house.setCutaway(b.dataset.cut === '' ? null : +b.dataset.cut); }); { const tip = $('#tip'), said = tip.textContent; house.addEventListener('cutwait', () => { tip.textContent = 'Opening the house'; tip.hidden = false; }); house.addEventListener('cutchange', () => { tip.hidden = true; tip.textContent = said; sync(); }); } house.addEventListener('lightened', () => { const tip = $('#tip'), said = tip.textContent; tip.textContent = 'The graphics card is short of memory: switched to lighter textures'; tip.hidden = false; setTimeout(() => { tip.hidden = true; tip.textContent = said; }, 7000); }); $$('#lift button').forEach(b => b.onclick = () => house.callElevator(+b.dataset.lift));
house.addEventListener('elevatorpanel', () => { controls.unlock(); });
const menu = open => { $('#bar').classList.toggle('open', open); $('#menuBtn').setAttribute('aria-expanded', open); };
const plan = () => { $('#map').hidden = !$('#map').hidden; menu(false); $('#planBtn').setAttribute('aria-pressed', !$('#map').hidden); }; $('#planBtn').onclick = plan;
$('#menuBtn').onclick = () => { const o = !$('#bar').classList.contains('open'); menu(o); if (o && innerWidth < 700 && !$('#map').hidden) { $('#map').hidden = true; $('#planBtn').setAttribute('aria-pressed', false); } };
$('#bar').addEventListener('click', e => { if (e.target.closest('#modes,#times,#helpBtn,#roomsBtn')) menu(false); });
function panel(id) { for (const [p, b] of [['#rooms', '#roomsBtn'], ['#help', '#helpBtn']]) { const show = p === id && $(p).hidden; $(p).hidden = !show; $(b).setAttribute('aria-expanded', show); } if (!$('#rooms').hidden) { controls.unlock(); $('#filter').focus(); } }
$('#roomsBtn').onclick = () => panel('#rooms'); $('#helpBtn').onclick = () => panel('#help');
const list = $('#list'); const groups = [['Outside', Object.entries(house.manifest.exterior.spawns).map(([k, s]) => [k, s.label])], ...FLOORS.map((f, i) => [f, Object.entries(house.rooms).filter(([, r]) => r.floor === i && !['closet', 'void', 'stair'].includes(r.kind)).map(([k, r]) => [k, r.label])])];
for (const [h, items] of groups) { const s = document.createElement('section'); s.innerHTML = `<h2>${h}</h2>`; for (const [k, l] of items) { const b = document.createElement('button'); b.textContent = l; b.dataset.go = k; b.onclick = () => { house.teleport(k); panel(null); canvas.focus(); }; s.append(b); } list.append(s); }
$('#filter').oninput = e => { const q = e.target.value.toLowerCase(); for (const s of list.children) { let any = false; for (const b of s.querySelectorAll('button')) { const m = b.textContent.toLowerCase().includes(q); b.hidden = !m; any ||= m; } s.hidden = !any; } };
{ const pick = v => { const k = v === 'classic' ? v : 'natural'; $('#look').value = k; if (house.lookName !== k) house.setLook(k); return k; }; pick(Q.get('look') || localStorage.getItem('cs-look')); $('#look').onchange = e => localStorage.setItem('cs-look', pick(e.target.value)); }
$('#autoDoors').onchange = e => { house.autoDoors = e.target.checked; }; $('#bright').oninput = e => { house.exposureBias = 2 ** +e.target.value; }; $('#quality').onchange = e => { store('cs-quality', e.target.value === 'auto' ? null : e.target.value); const u = new URL(location); u.searchParams.delete('quality'); location.href = u; };

// ---------------------------------------------------------------- plan
const map = $('#map'), mc = map.getContext('2d'); const M = { x0: -4, z0: -10.4, s: 24.5 }; let mapFloor = 0;
const mx = x => (x - M.x0) * M.s, mz = z => (z - M.z0) * M.s + 20;
function drawMap() { const p = house.player.pos, R = house.rooms[house.room]; mapFloor = R ? R.floor : Math.max(0, Math.min(3, Math.round((p.y - .3) / 3.048))); mc.clearRect(0, 0, map.width, map.height); mc.lineWidth = 2; mc.strokeStyle = '#17232b'; for (const [k, r] of Object.entries(house.rooms)) { if (r.floor !== mapFloor || r.kind === 'void') continue; mc.beginPath(); r.polygon.forEach(([x, z], i) => mc[i ? 'lineTo' : 'moveTo'](mx(x), mz(z))); mc.closePath(); mc.fillStyle = k === house.room ? '#8fd0d2' : r.kind === 'bath' ? '#dfe9ea' : r.kind === 'closet' ? '#e6e1d5' : '#fff'; mc.fill(); mc.stroke(); } mc.save(); mc.translate(mx(p.x), mz(p.z)); mc.rotate(-house.player.yaw); mc.fillStyle = '#d2452b'; mc.beginPath(); mc.moveTo(0, -15); mc.lineTo(9, 10); mc.lineTo(0, 5); mc.lineTo(-9, 10); mc.fill(); mc.restore(); }
map.onclick = e => { const r = map.getBoundingClientRect(), x = (e.clientX - r.x) / r.width * map.width / M.s + M.x0, z = ((e.clientY - r.y) / r.height * map.height - 20) / M.s + M.z0; for (const [, q] of Object.entries(house.rooms)) if (q.floor === mapFloor && house._inside(q.polygon, x, z)) { house.teleport({ position: [x, q.y, z], yaw: house.player.yaw * 180 / Math.PI, pitch: -4 }); canvas.focus(); return; } };
document.body.dataset.ready = '1'; if (Q.has('tour')) tour.start(+Q.get('tour') || 0).catch(console.error);
{ // full screen: a text button for mouse users, an icon that is always in reach on phones and tablets. iPhones allow it for videos only: there the page can be put on the Home Screen, which opens it without browser bars
  const b = $('#fullBtn'), f = $('#fsBtn'), iphone = /iPhone|iPod/.test(navigator.userAgent), alone = navigator.standalone || matchMedia('(display-mode: standalone), (display-mode: fullscreen)').matches; let tipT = 0;
  const tell = () => { const t = $('#tip'); t.textContent = 'iPhones keep full screen for videos. Instead, tap Share, then Add to Home Screen, and open Carolina Surf from there.'; t.classList.add('long'); t.hidden = false; clearTimeout(tipT); tipT = setTimeout(() => { t.hidden = true; t.classList.remove('long'); }, 9000); };
  const go = () => { if (controls.canFullscreen) controls.fullscreen().catch(() => { if (iphone) tell(); }); else tell(); canvas.focus(); };
  b.hidden = !controls.canFullscreen; f.hidden = alone || !(controls.canFullscreen || iphone); b.onclick = f.onclick = go;
  document.addEventListener('fullscreenchange', () => { const on = !!document.fullscreenElement; for (const q of [b, f]) q.setAttribute('aria-pressed', on); f.setAttribute('aria-label', on ? 'Leave full screen' : 'Full screen'); });      // in full screen Ctrl + W no longer closes the tab (Chrome, Edge)
}
if (!Q.has('noui')) {      // starts with the first click, key or touch
  const get = k => { try { return localStorage.getItem(k); } catch { return null; } }, put = (k, v) => { try { localStorage.setItem(k, v); } catch {} };
  const audio = window.audio = attachAudio(house, { volume: +(get('cs-volume') ?? .5), muted: get('cs-muted') === '1' || Q.has('mute') }); $('#volume').value = audio.volume; $('#sound').checked = !audio.muted;
  $('#volume').oninput = e => { audio.volume = +e.target.value; put('cs-volume', e.target.value); }; $('#sound').onchange = e => { audio.muted = !e.target.checked; put('cs-muted', e.target.checked ? '0' : '1'); };
}

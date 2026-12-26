/**
 * Mouse and keyboard controls for a DeckHouse instance. Thumb stick and buttons for phones and tablets: touch.js
 *   const controls = attachControls(house, { onAction });
 *   controls.enabled = false;   // pause input (menus, cutscenes)
 * Ctrl sprints: hold it, or tap it and keep moving (the sprint lasts until W is let go); a double tap on W does the same. Shift crouches, and sinks when flying. T or Esc frees the mouse.
 * Browsers close the tab on Ctrl + W and a page cannot prevent that in a normal window: so a tap is enough, leaving the page with Ctrl held asks first,
 * and in full screen (C.fullscreen()) Chrome and Edge hand the keys over.
 * Dispatches nothing itself: it sets house.input / house.look() and runs house.interaction() on click or E.
 */
const MOVE = new Set(['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'KeyQ', 'ShiftLeft', 'ShiftRight', 'ControlLeft', 'ControlRight']), OWN = new Set([...MOVE, 'KeyE', 'KeyF', 'KeyL', 'KeyT']);
export function attachControls(house, { pointerLock = !matchMedia('(pointer:coarse)').matches, interact = true, onAction = () => {}, onLock = () => {} } = {}) {
  const canvas = house.renderer.domElement, keys = {}, P = new Map(), ac = new AbortController(), on = (t, e, f, o = {}) => t.addEventListener(e, f, { signal: ac.signal, ...o }); let moved = 0, pinch = 0, tapW = -1e9, tapC = -1e9, dash = false, reload = false;
  const C = {
    enabled: true, keys, move: [0, 0, 0], run: false, crouch: false,      // move: right, up, back from the on-screen stick
    get locked() { return document.pointerLockElement === canvas; },
    lock() { if (pointerLock && house.mode !== 'orbit') canvas.requestPointerLock?.()?.catch?.(() => {}); }, unlock() { if (C.locked) document.exitPointerLock(); },
    use(x = 0, y = 0) { if (!interact) return null; const a = house.interaction(x, y); if (a) { a.run(); onAction(a); } return a; },
    get canFullscreen() { return !!document.fullscreenEnabled; },
    async fullscreen(want = !document.fullscreenElement) { if (!want) return document.exitFullscreen?.(); await document.documentElement.requestFullscreen({ navigationUI: 'hide' }); await navigator.keyboard?.lock?.([...OWN, 'KeyR', 'KeyM', 'KeyN']).catch(() => {}); },
    dispose() { ac.abort(); off(); }
  };
  const clear = () => { for (const k in keys) keys[k] = false; dash = false; }, moving = () => keys.KeyW || keys.ArrowUp || keys.KeyA || keys.KeyS || keys.KeyD, fwd = c => c === 'KeyW' || c === 'ArrowUp';
  on(document, 'pointerlockchange', () => { if (!C.locked) clear(); onLock(C.locked); });
  on(document, 'mousemove', e => { if (C.enabled && C.locked) house.look(e.movementX * .0021, e.movementY * .0021); });
  on(canvas, 'mousedown', () => { if (C.enabled && C.locked) C.use(); });
  on(canvas, 'pointerdown', e => { if (!C.enabled || C.locked || (C.touch && e.pointerType === 'touch' && house.mode !== 'orbit')) return; canvas.setPointerCapture(e.pointerId); P.set(e.pointerId, [e.clientX, e.clientY, e.button]); moved = 0; });
  on(canvas, 'pointermove', e => {
    const p = P.get(e.pointerId); if (!p || C.locked) return; const dx = e.clientX - p[0], dy = e.clientY - p[1]; moved += Math.abs(dx) + Math.abs(dy); p[0] = e.clientX; p[1] = e.clientY;
    if (house.mode === 'orbit' && P.size === 2) { const [a, b] = [...P.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (pinch) house.zoom(pinch / d); pinch = d; return; }
    if (house.mode === 'orbit') { if (p[2] === 2 || e.shiftKey) house.pan(dx, dy); else house.look(dx * .0065, dy * .005); } else house.look(-dx * .0032, -dy * .0032);
  });
  on(canvas, 'pointerup', e => { const p = P.get(e.pointerId); P.delete(e.pointerId); pinch = 0; if (!p || moved > 6 || house.mode === 'orbit') return; const r = canvas.getBoundingClientRect(); if (!C.use((e.clientX - r.x) / r.width * 2 - 1, 1 - (e.clientY - r.y) / r.height * 2)) C.lock(); });
  on(canvas, 'pointercancel', e => { P.delete(e.pointerId); pinch = 0; }); on(canvas, 'contextmenu', e => e.preventDefault());
  on(canvas, 'wheel', e => { e.preventDefault(); if (C.enabled && house.mode === 'orbit') house.zoom(Math.exp(e.deltaY * .001)); }, { passive: false });
  on(window, 'keydown', e => {
    if (e.key === 'Meta') { clear(); return; } const ctrl = e.code.startsWith('Control'); if (e.ctrlKey && e.code === 'KeyR') reload = true;
    if (!C.enabled || e.metaKey || e.altKey || e.ctrlKey && !ctrl && !(OWN.has(e.code) && (C.locked || moving() || /^(Key[WASD]|Arrow)/.test(e.code))) || (/INPUT|SELECT|TEXTAREA/.test(e.target.tagName) && e.target.type !== 'checkbox')) return;
    if (MOVE.has(e.code)) { if (e.code === 'Space' && /BUTTON|INPUT/.test(e.target.tagName)) return; keys[e.code] = true; if (e.code.startsWith('Arrow') || e.code === 'Space') e.preventDefault(); }
    if (e.ctrlKey && OWN.has(e.code)) e.preventDefault();
    if (e.repeat) return; if (ctrl && moving()) dash = true; if (fwd(e.code)) { const t = performance.now(); if (t - tapW < 300 || t - tapC < 700) dash = true; tapW = t; } if (e.code === 'KeyT') C.unlock(); if (e.code === 'Space') house.jump(); if (e.code === 'KeyE') C.use(); if (e.code === 'KeyL') house.toggleRoomLights(); if (e.code === 'KeyF') house.setMode(house.mode === 'fly' ? 'walk' : 'fly');
  });
  on(window, 'keyup', e => { if (e.key === 'Meta') clear(); keys[e.code] = false; if (e.code.startsWith('Control')) tapC = performance.now(); if (fwd(e.code) || !moving()) dash = false; });
  on(window, 'beforeunload', e => { if (!reload && house.mode !== 'orbit' && (keys.ControlLeft || keys.ControlRight)) { e.preventDefault(); e.returnValue = ''; clear(); } }); on(window, 'blur', clear);
  const off = house.onUpdate(() => { const k = (...c) => +c.some(q => keys[q]), i = house.input; if (!C.enabled) { i.x = i.y = i.z = 0; i.run = i.crouch = false; return; } i.x = k('KeyD', 'ArrowRight') - k('KeyA', 'ArrowLeft') + C.move[0]; i.z = k('KeyS', 'ArrowDown') - k('KeyW', 'ArrowUp') + C.move[2]; const fly = house.mode === 'fly', sh = k('ShiftLeft', 'ShiftRight'); i.y = k('Space') - Math.max(k('KeyQ'), fly ? sh : 0) + C.move[1]; i.crouch = !fly && (!!sh || C.crouch); i.run = !i.crouch && (!!k('ControlLeft', 'ControlRight') || dash || C.run); });
  return C;
}

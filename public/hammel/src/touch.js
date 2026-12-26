/**
 * On-screen controls like those of a mobile game: a thumb stick that appears under the left thumb, drag anywhere on the right to look,
 * round buttons for use / jump (up and down when flying). A tap on something uses it.
 * They go away as soon as a hardware keyboard or a mouse is used and come back with the next touch once the keyboard has been quiet for a while.
 *   const touch = attachTouch(house, controls, { root: element, onChange: visible => {} });
 *   touch.visible, touch.show(), touch.hide(), touch.dispose()
 */
const RADIUS = 58, TAP_MS = 260, TAP_PX = 11, KEY_QUIET = 15000, LOOK = .0062, LOOK_V = .0055;      // radians per pixel of thumb travel, sideways and up / down (screens 800 px wide)
export function attachTouch(house, controls, { root, start = matchMedia('(pointer:coarse)').matches, onChange = () => {} } = {}) {
  root.innerHTML = '<div class="t-stick"><i></i></div><div class="t-btns"><button class="t-use" tabindex="-1" hidden></button><button class="t-a" tabindex="-1" aria-label="Jump"></button><button class="t-b" tabindex="-1" aria-label="Down"></button></div>';
  const canvas = house.renderer.domElement, stick = root.querySelector('.t-stick'), knob = stick.firstElementChild, use = root.querySelector('.t-use'), a = root.querySelector('.t-a'), b = root.querySelector('.t-b');
  const ac = new AbortController(), on = (t, e, f, o = {}) => t.addEventListener(e, f, { signal: ac.signal, ...o }), P = new Map(); let lastKey = -1e9, hold = 0, checkIn = 0;
  const T = {
    visible: false,
    show() { if (!T.visible) { T.visible = true; root.hidden = false; onChange(true); } }, hide() { if (T.visible) { T.visible = false; root.hidden = true; rest(); onChange(false); } },
    dispose() { ac.abort(); off(); rest(); root.innerHTML = ''; }
  };
  const rest = () => { P.clear(); hold = 0; controls.move[0] = controls.move[1] = controls.move[2] = 0; controls.run = controls.crouch = false; b.classList.remove('set'); stick.classList.remove('on', 'run'); stick.style.left = stick.style.top = ''; knob.style.transform = ''; };
  const walking = () => house.mode !== 'orbit';
  const steer = (p, x, y) => {
    let dx = x - p.x0, dy = y - p.y0; const l = Math.hypot(dx, dy), far = l > RADIUS * 1.45, k = l > RADIUS ? RADIUS / l : 1; dx *= k; dy *= k; knob.style.transform = `translate(${dx}px,${dy}px)`;
    const m = Math.min(1, l / RADIUS), g = m < .14 ? 0 : (m - .14) / .86; controls.move[0] = l ? dx / Math.min(l, RADIUS) * g : 0; controls.move[2] = l ? dy / Math.min(l, RADIUS) * g : 0; controls.run = far; stick.classList.toggle('run', far);
  };
  on(canvas, 'pointerdown', e => {
    if (e.pointerType !== 'touch') { if (e.pointerType === 'mouse') T.hide(); return; } if (!controls.enabled) return;
    if (performance.now() - lastKey > KEY_QUIET) T.show(); if (!walking()) return; e.preventDefault(); canvas.setPointerCapture(e.pointerId);
    const left = T.visible && e.clientX < innerWidth * .42 && ![...P.values()].some(p => p.kind === 'move'), p = { kind: left ? 'move' : 'look', x0: e.clientX, y0: e.clientY, x: e.clientX, y: e.clientY, t: performance.now(), d: 0 }; P.set(e.pointerId, p);
    if (left) { stick.classList.add('on'); stick.style.left = p.x0 + 'px'; stick.style.top = p.y0 + 'px'; }
  });
  const drag = e => { const p = P.get(e.pointerId); if (!p) return; const dx = e.clientX - p.x, dy = e.clientY - p.y; p.x = e.clientX; p.y = e.clientY; p.d = Math.max(p.d, Math.hypot(p.x - p.x0, p.y - p.y0)); if (!controls.enabled || !walking()) return; if (p.kind === 'move') steer(p, p.x, p.y); else if (p.d > 3) { const s = Math.min(1.5, Math.max(.7, 800 / Math.max(innerWidth, 1))); house.look(dx * LOOK * s, dy * LOOK_V * s); } };
  const end = e => {
    const p = P.get(e.pointerId); if (!p) return; P.delete(e.pointerId);
    if (p.kind === 'move') { controls.move[0] = controls.move[2] = 0; controls.run = false; knob.style.transform = ''; stick.classList.remove('on', 'run'); stick.style.left = stick.style.top = ''; }
    if (p.kind === 'lift') { hold = 0; controls.move[1] = 0; p.el.classList.remove('on'); }
    if (e.type === 'pointerup' && e.currentTarget === canvas && p.d < TAP_PX && performance.now() - p.t < TAP_MS && walking() && controls.enabled) { const r = canvas.getBoundingClientRect(); controls.use((e.clientX - r.x) / r.width * 2 - 1, 1 - (e.clientY - r.y) / r.height * 2); }
  };
  for (const t of [canvas, a, b, use]) { on(t, 'pointermove', drag); on(t, 'pointerup', end); on(t, 'pointercancel', end); }
  // buttons can be held while the same thumb keeps turning the view
  const press = (el, kind, f) => on(el, 'pointerdown', e => { e.preventDefault(); el.setPointerCapture(e.pointerId); P.set(e.pointerId, { kind, el, x0: e.clientX, y0: e.clientY, x: e.clientX, y: e.clientY, t: performance.now(), d: 0 }); el.classList.add('on'); f(); });
  press(a, 'lift', () => { if (house.mode === 'fly') { hold = 1; controls.move[1] = 1; } else house.jump(); }); press(b, 'lift', () => { if (house.mode === 'fly') { hold = -1; controls.move[1] = -1; } else { controls.crouch = !controls.crouch; b.classList.toggle('set', controls.crouch); } }); press(use, 'lift', () => controls.use());
  on(window, 'keydown', e => { if (/^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName)) return; lastKey = performance.now(); T.hide(); });      // typing in a text field may be the on-screen keyboard
  on(window, 'blur', rest); on(document, 'gesturestart', e => e.preventDefault()); on(root, 'contextmenu', e => e.preventDefault());
  const off = house.onUpdate(dt => {
    if (!T.visible) return; const w = walking(); stick.hidden = a.hidden = !w; b.hidden = !w; if (a.dataset.fly !== String(house.mode === 'fly')) { a.dataset.fly = house.mode === 'fly'; a.setAttribute('aria-label', house.mode === 'fly' ? 'Up' : 'Jump'); b.setAttribute('aria-label', house.mode === 'fly' ? 'Down' : 'Crouch'); a.parentNode.classList.toggle('fly', house.mode === 'fly'); controls.crouch = false; b.classList.remove('set'); }
    if ((checkIn -= dt) > 0) return; checkIn = .16; const i = w ? house.interaction() : null; use.hidden = !i; if (i && use.textContent !== i.label) use.textContent = i.label;
  });
  if (start) T.show(); else root.hidden = true;
  return T;
}

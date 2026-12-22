// Discuss your firm's future. Movement here answers people and never holds them up.
OI.scene(({ $, $$, make, clamp, phone, moving, calm, ok, store }) => {
  const page = window.page, flow = $('.flow'); if (!page || !ok) return; const form = $('.flow-form', flow), step = () => page.cur().step;
  // what someone ticked on the Firms page is already chosen here
  try { const said = JSON.parse(store('because') || '[]'); if (said.length && !page.state.mind.length) page.setState({ mind: said }); } catch (e) { /* nothing was carried over */ }

  // ---------- D1 the room fills with light ----------
  const room = OI.table($('.flow-img img', flow)); const HOUR = { '10:00 am': .54, '11:30 am': .62, '2:00 pm': .74, '4:00 pm': .85, '5:30 pm': .95 }; const FIRST = phone ? .12 : .29, SECOND = phone ? .32 : .44; let pulled = false;
  const light = () => { const c = page.cur(); const r = c.step === 1 ? FIRST : c.step === 2 ? SECOND : c.step === 3 ? HOUR[c.time] || .49 : 1; if (Math.abs(r - room.reach) > .001) room.to(r, c.step === 3 && c.time ? .9 : 1.5); if (c.step === 5 && !pulled) { pulled = true; room.go.then(() => gsap.delayedCall(moving ? .9 : 0, room.pull)); } };
  room.reach = moving ? 0 : FIRST; room.go.then(light);

  // ---------- D3 fields ----------
  const good = { email: (v) => /^[^@ ]+@[^@ ]+[.][^@ ]+$/.test(v.trim()) };
  $$('input, textarea', flow).forEach((f) => { const u = make('<i class="under" aria-hidden="true"></i>'); const hold = make('<div class="field"></div>'); f.before(hold); hold.append(f, u); const see = () => u.classList.toggle('good', (good[f.id] || ((v) => v.trim().length > 1))(f.value)); f.addEventListener('input', see); f.addEventListener('blur', see); see(); });
  flow.classList.add('lined');
  // choices: the light comes in from the side you pressed
  $$('[data-on-click]', flow).filter((b) => /^(sizes|does|minds|times)\./.test(b.dataset.onClick)).forEach((b) => { b.classList.add('chip'); b.addEventListener('pointerdown', (e) => { const r = b.getBoundingClientRect(); b.classList.toggle('right', e.clientX > r.left + r.width / 2); }); });
  // ---------- D4 the calendar ----------
  const cells = $$('[data-on-click^="days."]', flow), grid = cells[0].parentElement, clip = make('<div class="month"></div>'), glide = make('<i class="glide" aria-hidden="true"></i>'); grid.before(clip); clip.append(grid); grid.classList.add('days'); grid.append(glide); let had = false;
  const seat = (jump) => { const on = cells.find((c) => c.getAttribute('aria-pressed') === 'true'); if (!on || !grid.offsetWidth) { glide.style.opacity = 0; had = false; return; } const to = { x: on.offsetLeft, y: on.offsetTop, width: on.offsetWidth, height: on.offsetHeight }; glide.style.opacity = 1; if (!had || jump || !moving) gsap.set(glide, to); else gsap.to(glide, { ...to, duration: .35, overwrite: true }); had = true; };
  addEventListener('resize', () => seat(true));

  const steps = Object.fromEntries([1, 2, 3, 4, 5].map((n) => [n, $(`[data-if="s${n}"]`, flow)])); const mark = Object.fromEntries([1, 2, 3, 4].map((n) => { const p = $('p', steps[n]); p.innerHTML = `Step <span class="roll"><b>${n}</b></span> of 4`; return [n, $('.roll', p)]; })); form.style.position = 'relative';
  const slip = (el, box, y, x, duration) => { // the old state leaves while the new one is already there to be used
    const g = el.cloneNode(true); g.setAttribute('aria-hidden', 'true'); g.inert = true; $$('[id]', g).forEach((e) => e.removeAttribute('id')); $$('input, textarea', g).forEach((e, i) => { e.value = $$('input, textarea', el)[i].value; }); $$('[data-on-click]', g).forEach((e) => e.removeAttribute('data-on-click')); g.style.cssText += `;position:absolute;left:${el.offsetLeft}px;top:${el.offsetTop}px;width:${el.offsetWidth}px;pointer-events:none;margin:0`; box.append(g); gsap.to(g, { y, x, opacity: 0, duration, ease: 'power2.out', onComplete: () => g.remove() });
  };
  const set = page.setState.bind(page);
  page.setState = (o) => {
    const a = page.cur(); const n = o.step === undefined || o.step === null ? a.step : o.step; const turn = n !== a.step, shift = o.shift !== undefined && o.shift !== a.shift; const dir = n > a.step ? 1 : -1;
    if (turn && moving) slip(steps[a.step].firstElementChild, form, -24 * dir, 0, .3); if (shift && moving && step() === 3) slip(grid, clip, 0, o.shift > a.shift ? -grid.offsetWidth : grid.offsetWidth, .35);
    set(o); const b = page.cur(); light(); const dayed = b.day !== a.day; if (turn || shift || dayed) seat(turn || shift);
    if (!moving) return;
    if (shift && b.step === 3) gsap.fromTo(grid, { x: o.shift > a.shift ? grid.offsetWidth : -grid.offsetWidth }, { x: 0, duration: .35, clearProps: 'transform' });
    if (dayed && b.step === 3) gsap.fromTo($$('[data-on-click^="times."]', flow), { y: 10, opacity: .15 }, { y: 0, opacity: 1, duration: .3, stagger: .04, clearProps: 'transform,opacity' });
    if (turn) { gsap.fromTo(steps[n].firstElementChild, { y: 24 * dir, opacity: .1 }, { y: 0, opacity: 1, duration: .38, clearProps: 'transform,opacity' });
      if (mark[n]) { const r = mark[n]; r.innerHTML = `<b>${n}</b><b class="was" aria-hidden="true">${a.step > 4 ? 4 : a.step}</b>`; r.classList.toggle('dn', dir < 0); gsap.fromTo(r.children, { yPercent: 100 * dir }, { yPercent: 0, duration: .4, ease: 'build', onComplete: () => { r.innerHTML = `<b>${n}</b>`; } }); }
      if (n === 5) thanks(); }
  };
  // a mistake: the line shakes once and the words rise under it
  $$('[data-on-click="next"]', flow).forEach((b) => b.addEventListener('click', () => { const c = page.cur(); if (!moving || !c.tried) return; const e = page.check(c); Object.keys(e).forEach((k) => { const f = document.getElementById(k); if (f) { gsap.fromTo(f.parentElement, { x: 0 }, { keyframes: { x: [0, -4, 4, -2, 0] }, duration: .32, ease: 'none', clearProps: 'transform' }); const m = $('#' + k + '-err', flow); if (m) gsap.fromTo(m, { y: 10, opacity: 0 }, { y: 0, opacity: 1, duration: .3, clearProps: 'transform,opacity' }); } }); if (e.note) gsap.fromTo($('[role=alert]', steps[c.step]), { y: 10, opacity: 0 }, { y: 0, opacity: 1, duration: .3, clearProps: 'transform,opacity' }); }));

  // ---------- D5 thank you ----------
  const mark5 = $('.head header a svg') || $('header a svg');
  const badge = mark5.cloneNode(false); badge.append($('path', mark5).cloneNode(true)); badge.setAttribute('width', phone ? 44 : 62); badge.setAttribute('height', phone ? 56 : 78); $('path', badge).style.visibility = ''; $('path', badge).setAttribute('fill', '#fff'); badge.classList.add('badge'); const title = $('h1', steps[5]); title.before(badge);
  const thanks = () => { title.classList.add('lights'); gsap.fromTo(title, { backgroundPosition: '100% 0' }, { backgroundPosition: '0% 0', duration: 1.1, delay: .2, onComplete: () => title.classList.remove('lights') }); const l = OI.logo(badge); gsap.delayedCall(.3, () => l.turn(1, 1.6));
    const rows = $$('[style*="border-top: 1px solid"]', steps[5]); gsap.fromTo(rows.flatMap((r) => [...r.children]), { y: -16, opacity: .1 }, { y: 0, opacity: 1, duration: .5, stagger: .09, delay: .75, clearProps: 'transform,opacity' }); };
});
OI.finish();

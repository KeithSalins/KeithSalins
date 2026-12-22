// Firms
OI.scene(({ $, $$, make, clamp, mix, lay, whole, stage, phone, touch, moving, calm, ok, store }) => {
  const m = (k) => $(`[data-m="${k}"]`);

  // ---------- F1 a walk along the river ----------
  (() => {
    const sec = m('F1'), img = $('.city', sec), rows = $$('a[data-row]', sec);
    if (moving && !phone) { img.style.setProperty('width', '122%', 'important'); }
    const st = stage(img, 2400, 1170); const plan = make(OI.city.plan()); if (moving && !phone) { img.style.marginLeft = '-11%'; st.fit(); }
    const front = whole(st, 'city-front'), civic = whole(st, 'city-civic'), towers = whole(st, 'city-towers'); const lamps = $('.gfw', plan), fl = $$('.fl', plan);
    if (!moving) { $('.yours', plan).setAttribute('opacity', 0); OI.ready([front]).then(() => lay(st, [plan, front])); return; }
    gsap.set(fl, { opacity: 0 }); $('.gfw', plan).setAttribute('opacity', 1); const lamp = [...lamps.children]; gsap.set(lamp, { opacity: 0 });
    OI.ready([front, civic, towers]).then(() => {
      const L = [[lay(st, [towers]), .55], [lay(st, [civic, plan]), 1], [lay(st, [front]), 1.35]]; img.style.opacity = 0; L.forEach(([e]) => { e.style.transformOrigin = '0 0'; });
      const lo = phone ? -900 : -165, hi = phone ? 215 : 165; const cam = { x: 0, z: 1 }; let want = 0;
      const set = () => { const z = cam.z; L.forEach(([e, d]) => { const x = cam.x * mix(1, d, .32); e.style.transform = `translate3d(${x - 1450 * (z - 1)}px,${958 * (1 - z)}px,0) scale(${z})`; }); }; set();
      const glide = (x, z = 1, duration = 1.5) => gsap.to(cam, { x: clamp(x, lo * 1.6, hi), z, duration, ease: 'light', overwrite: true, onUpdate: set });
      // birds, once
      const birds = make(`<svg ${OI.NS} viewBox="0 0 2400 1170" width="2400" height="1170" fill="none" stroke="#0b0b0b" stroke-width="3" stroke-linecap="round">${[[0, 0, 1], [70, 34, .8], [128, -14, .9], [190, 46, .7], [-60, 52, .75]].map(([x, y, s]) => `<g class="bird" transform="translate(${x} ${y}) scale(${s})"><path d="M-17-5Q-9-13 0 0Q9-13 17-5"/></g>`).join('')}</svg>`);
      lay(st, [birds]); const wings = $$('.bird path', birds); gsap.set(birds, { x: phone ? 100 : -200, y: 330 });
      OI.once(st.box, () => { gsap.to(birds, { x: phone ? 1700 : 2600, duration: 9, ease: 'none', delay: .8, onComplete: () => birds.remove() }); gsap.to(birds, { y: 190, duration: 4.5, ease: 'sine.inOut', yoyo: true, repeat: 1, delay: .8 }); wings.forEach((w, i) => gsap.to(w, { scaleY: -.45, transformOrigin: '50% 100%', duration: .24 + i * .02, repeat: 36, yoyo: true, ease: 'sine.inOut' })); gsap.to(lamp, { opacity: 1, duration: .25, stagger: { amount: 2.2, from: 'random' }, delay: 1 }); }, 'top 70%');
      const show = (yes) => gsap.to(fl, { opacity: yes ? 1 : 0, duration: .12, stagger: yes ? .11 : { each: .05, from: 'end' }, overwrite: true });
      if (phone) {
        st.box.style.touchAction = 'pan-y'; st.box.style.cursor = 'grab'; let from = null, v = 0, at = 0;
        st.box.addEventListener('pointerdown', (e) => { from = [e.clientX, cam.x]; at = e.clientX; v = 0; gsap.killTweensOf(cam); cam.z = 1; st.box.setPointerCapture(e.pointerId); });
        st.box.addEventListener('pointermove', (e) => { if (!from) return; v = e.clientX - at; at = e.clientX; cam.x = clamp(from[1] + (e.clientX - from[0]) / st.s, lo, hi); set(); });
        const up = () => { if (from) { from = null; gsap.to(cam, { x: clamp(cam.x + v * 12, lo, hi), duration: .9, onUpdate: set }); } }; st.box.addEventListener('pointerup', up); st.box.addEventListener('pointercancel', up);
        OI.once(rows[0], () => { if (!from) glide(-760, 1, 2.2); }, 'top 86%'); OI.once(rows[1], () => show(true), 'top 80%'); return;
      }
      OI.pointer(st.box, (u) => { want = mix(hi, lo, u); glide(want); });
      OI.point(rows[0], () => { glide(-110, 1.3, 1.6); gsap.fromTo(lamp, { opacity: 0 }, { opacity: 1, duration: .2, stagger: { amount: .8, from: 'random' }, overwrite: true }); }, () => glide(want));
      OI.point(rows[1], () => { glide(-230, 1.3, 1.6); show(true); }, () => { glide(want); show(false); });
    });
  })();

  // ---------- F2 the two lists meet, F3 the closing ----------
  const NEXT = ['Who takes over from me', 'We can’t hire fast enough', 'Where to start with AI'];
  (() => {
    if (!ok) return; const sec = m('F2'), grid = sec.firstElementChild, [left, right] = $$('ul', sec), li = $$('li', right); let on = []; try { on = JSON.parse(store('because') || '[]'); } catch (e) { on = []; }
    const talk = make('<div class="talk" aria-live="polite"><div class="talk-in"><p>Then we should talk.</p><a class="cta" href="discuss.html">Discuss your firm’s future</a></div></div>'); right.after(talk); const inner = $('.talk-in', talk);
    const say = () => { const yes = on.length > 0; if (yes) inner.hidden = false; talk.classList.toggle('on', yes); if (!yes) inner.hidden = true; };
    li.forEach((l, i) => { const b = make(`<button type="button" class="mine" aria-pressed="${on.includes(NEXT[i])}"><span>${l.innerHTML}</span></button>`); l.replaceChildren(b); l.style.padding = 0; l.dataset.ruled = 1; b.addEventListener('click', () => { on = on.includes(NEXT[i]) ? on.filter((x) => x !== NEXT[i]) : [...on, NEXT[i]]; store('because', on.length ? JSON.stringify(on) : null); b.setAttribute('aria-pressed', on.includes(NEXT[i])); say(); }); }); say();
    const h = $('h2', m('F3'));
    if (!moving) return;
    const heads = $$('h2', sec); const beam = make('<i class="seam" aria-hidden="true"></i>'); grid.style.position = 'relative'; grid.append(beam); gsap.set(beam, { scaleY: 0 });
    const L = $$('li', left); L.forEach((l) => { l.dataset.ruled = 1; }); const prep = (els, x) => els.forEach((l) => { const r = make(`<i class="rule" aria-hidden="true" style="top:-1px;background:${getComputedStyle(l).borderTopColor};transform-origin:${x < 0 ? '0' : '100%'} 50%"></i>`); l.style.position = 'relative'; l.style.borderTopColor = 'transparent'; l._r = r; l._w = [...l.childNodes].filter((n) => n.nodeType === 1); if (!l._w.length) { const s = document.createElement('span'); s.style.display = 'block'; s.append(...l.childNodes); l.append(s); l._w = [s]; } l.append(r); gsap.set(r, { scaleX: 0 }); gsap.set(l._w, { x, opacity: .25 }); });
    prep(L, -46); prep(li, 46); const run = (els, d = 0) => gsap.timeline({ delay: d }).to(els.map((l) => l._r), { scaleX: 1, duration: .7, stagger: .07, ease: 'build' }).to(els.flatMap((l) => l._w), { x: 0, opacity: 1, duration: .7, stagger: .07, clearProps: 'transform,opacity' }, .15);
    if (phone) { OI.once(left, () => run(L)); OI.once(right, () => run(li)); } else OI.once(left, () => { run(L); run(li, .1); gsap.to(beam, { scaleY: 1, duration: .8, ease: 'build', delay: 1.15 }); });
    const t = OI.light(h, { now: null }); OI.once(h, () => (on.length ? t.progress(1) : t.play()));
  })();
});
OI.finish();

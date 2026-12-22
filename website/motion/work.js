// The work
OI.scene(({ $, $$, make, clamp, mix, pic, lay, whole, stage, phone, touch, moving, calm, ok }) => {
  const m = (k) => $(`[data-m="${k}"]`); const TICK = `<svg class="tick" ${OI.NS} viewBox="0 0 22 18" width="20" height="16" aria-hidden="true"><path d="M2 10l6 6L20 2" fill="none" stroke="currentColor" stroke-width="1.8"/></svg>`;

  // ---------- W2 follow one flag ----------
  (() => {
    const page = window.page; const sec = m('W2'); if (!page) return; const demo = $('.demo', sec), rows = $$('.ln', demo), panel = $('.panel', demo), list = rows[0].parentElement; const one = matchMedia('(max-width: 900px)');
    const docs = [
      ['Invoice KL/2291', 'Kaveri Logistics', [['Freight, Pune to Bengaluru', '₹2,40,000']], 0], ['Invoice MI-118', 'Meridian Interiors', [['Design fees, second floor', '₹1,80,000'], ['Site visits, included', '₹0']], 0],
      ['PAN status check', 'R. Prakash', [['PAN on file', 'Inoperative'], ['Rate that applies', '20%']], 0], ['Bill for September', 'City Electricity', [['Energy charges', '₹3,12,500']], 0],
      ['Challan', 'Tax deducted in October', [['Due', '7 November'], ['Paid', '10 November']], 1], ['Rent agreement', 'Whitefield Estates', [['Clause 4, monthly rent', '₹1,50,000']], 0]];
    const paper = make('<div class="paper" hidden></div>'); const hold = make('<div class="holder"></div>'); panel.replaceWith(hold); hold.append(paper, panel); const src = $('.show-src', panel);
    const fill = (i) => { const d = docs[i]; paper.innerHTML = `<p class="pt">${d[0]}</p><p class="ps">${d[1]}</p>${d[2].map((l, j) => `<p class="pl"><span>${l[0]}</span><span>${l[1]}</span>${j === d[3] ? `<svg class="ring" ${OI.NS} fill="none" stroke="#000" stroke-width="2" aria-hidden="true"><path/></svg>` : ''}</p>`).join('')}<p class="pn">Made up, for illustration.</p>`; };
    const open = (yes) => { src.setAttribute('aria-expanded', yes); src.textContent = yes ? 'Put it back' : 'Show me the source'; if (yes) { fill(page.state.pick); paper.hidden = false; const g = $('.ring', paper), k = g.parentElement; $('path', g).setAttribute('d', OI.ring(k.offsetWidth + 28, k.offsetHeight)); }
      if (!moving) { paper.hidden = !yes; return; } gsap.killTweensOf(paper); if (yes) { gsap.fromTo(paper, { yPercent: 100, rotation: 0 }, { yPercent: 0, rotation: -1.2, duration: .6 }); gsap.fromTo($('.ring path', paper), { drawSVG: '0%' }, { drawSVG: '100%', duration: .7, delay: .45, ease: 'build' }); } else gsap.to(paper, { yPercent: 100, rotation: 0, duration: .35, ease: 'build', onComplete: () => { paper.hidden = true; } }); };
    src.addEventListener('click', () => open(src.getAttribute('aria-expanded') !== 'true'));
    const wire = make('<i class="wire" aria-hidden="true"></i>'); demo.append(wire); demo.style.position = 'relative';
    const words = () => $$('.panel > p, .panel > h3, .panel .asks, .panel .signed', demo).filter((e) => !e.closest('[hidden]'));
    const aim = (i, d = .3) => { if (one.matches) { rows[i].after(hold); wire.style.display = 'none'; return; } if (hold.parentElement !== demo) demo.append(hold); wire.style.display = ''; const r = rows[i].getBoundingClientRect(), b = demo.getBoundingClientRect(), p = hold.getBoundingClientRect(); wire.style.left = r.right - b.left + 'px'; wire.style.width = p.left - r.right + 'px'; const y = Math.min(r.top - b.top + r.height / 2, p.bottom - b.top - 20); if (ok) gsap.to(wire, { y, duration: moving ? d : 0, overwrite: 'auto' }); else wire.style.transform = `translateY(${y}px)`; };
    let last = page.state.pick;
    page.after = (why) => { const i = page.state.pick; if (i < 0) return; if (i !== last) { if (src.getAttribute('aria-expanded') === 'true') open(false); aim(i); if (moving) gsap.fromTo(words(), { y: 16, opacity: 0 }, { y: 0, opacity: 1, duration: .3, stagger: .02, clearProps: 'transform,opacity' }); last = i; } else if (why === 'answer' && moving) { gsap.fromTo($('h3 span', panel), { yPercent: 60, opacity: 0 }, { yPercent: 0, opacity: 1, duration: .4 }); const s = $('.signed path', panel); if (s) gsap.fromTo(s, { drawSVG: '0%' }, { drawSVG: '100%', duration: .7, ease: 'build' }); } };
    const good = (i) => { if (page.rows()[i].ok) { rows[i].classList.add('fine'); rows[i].lastElementChild.insertAdjacentHTML('beforeend', TICK); if (moving) gsap.from($('.tick path', rows[i]), { drawSVG: '0%', duration: .3 }); } };
    addEventListener('resize', () => page.state.pick >= 0 && aim(page.state.pick, 0));
    if (!moving) { rows.forEach((_, i) => good(i)); requestAnimationFrame(() => aim(page.state.pick, 0)); return; }
    // the light reads down the rows and stops at the first one that needs a person
    let busy = true; const bar = make('<i class="reader" aria-hidden="true"></i>'); list.style.position = 'relative'; list.append(bar); page.setState({ pick: -1 }); last = -1; gsap.set(wire, { scaleX: 0 }); gsap.set(hold, { opacity: .16 });
    const y = (i) => rows[i].offsetTop + rows[i].offsetHeight; const stop = () => { busy = false; };
    rows.forEach((r) => r.addEventListener('click', () => { if (busy) { busy = false; gsap.to(bar, { opacity: 0, duration: .2 }); rows.forEach((q, i) => !q.classList.contains('fine') && good(i)); } gsap.to(wire, { scaleX: 1, duration: .3 }); gsap.to(hold, { opacity: 1, duration: .3 }); }));
    OI.once(list, () => {
      const t = gsap.timeline(); const live = (f) => () => busy && f(); t.fromTo(bar, { y: 0, opacity: 0 }, { opacity: 1, duration: .2 });
      t.to(bar, { y: () => y(0), duration: .45, ease: 'build' }).call(live(() => good(0))).to({}, { duration: .3 }).to(bar, { y: () => y(1), duration: .45, ease: 'build' }).to({}, { duration: .25 })
        .call(live(() => { page.setState({ pick: 1 }); last = 1; aim(1, 0); gsap.to(wire, { scaleX: 1, duration: .4, ease: 'build' }); gsap.to(hold, { opacity: 1, duration: .3, delay: .25 }); gsap.fromTo(words(), { clipPath: 'inset(0 100% 0 0)', opacity: .3 }, { clipPath: 'inset(0 0% -20% 0)', opacity: 1, duration: .5, stagger: .2, delay: .35, ease: 'none', clearProps: 'clipPath,opacity' }); })).to({}, { duration: 2.2 });
      [2, 3, 4, 5].forEach((i) => t.to(bar, { y: () => y(i), duration: .4, ease: 'build' }).call(live(() => good(i))).to({}, { duration: .2 })); t.to(bar, { opacity: 0, duration: .3 }).call(stop);
    }, 'top 62%');
  })();

  // ---------- W4 hide and find ----------
  (() => {
    const at = $('[data-find]'); if (!at) return;
    const L = [['Paper, 40 reams at ₹260', '₹10,400'], ['Courier, 18 parcels at ₹120', '₹2,160'], ['Tea, 22 days at ₹350', '₹7,700'], ['Printer lease, 3 months at ₹2,800', '₹8,400'], ['Taxis, 14 trips at ₹310', '₹4,340'], ['Software, 25 seats at ₹640', '₹16,000'], ['Chairs, 12 at ₹4,500', '₹45,000'], ['Cleaning, 4 weeks at ₹1,500', '₹6,000'], ['Files, 60 at ₹45', '₹2,700']]; const BAD = 6;
    const body = L.map(([a, b], i) => `<div class="fl" data-i="${i}"><span>${a}</span><span>${b}</span></div>`).join('');
    const ui = make(`<div class="find"><div class="find-say"><p class="find-q">One of these lines is wrong. Can you find it?</p><div><button type="button" class="plain find-go">Show me</button></div></div><div class="find-page"><div class="fdark" aria-hidden="true">${body}</div><div class="flit">${body}<svg class="ring" ${OI.NS} fill="none" stroke="#000" stroke-width="2.2" aria-hidden="true"><path/></svg></div></div></div>`); at.append(ui);
    const pg = $('.find-page', ui), lit = $('.flit', ui), say = $('.find-q', ui), go = $('.find-go', ui), ring = $('.ring', ui), bad = $$('.fl', lit)[BAD]; say.setAttribute('aria-live', 'polite');
    const place = () => { ring.style.top = bad.offsetTop + 'px'; ring.style.height = bad.offsetHeight + 'px'; $('path', ring).setAttribute('d', OI.ring(ring.clientWidth || pg.offsetWidth - 16, bad.offsetHeight)); }; const answer = 'Twelve chairs at ₹4,500 come to ₹54,000. The agent went straight to it.';
    if (!moving) { place(); say.textContent = 'One line is wrong. ' + answer; go.remove(); lit.style.clipPath = 'none'; return; }
    const o = { x: 130, y: 70, r: 0 }; let over = false, idle = null, t0 = 0; const R = phone ? 66 : 92; const set = () => { lit.style.clipPath = `circle(${o.r}px at ${o.x}px ${o.y}px)`; }; set(); place(); gsap.set($('path', ring), { drawSVG: '0%' }); const xTo = gsap.quickTo(o, 'x', { duration: .35, onUpdate: set }), yTo = gsap.quickTo(o, 'y', { duration: .35, onUpdate: set });
    const end = (mine) => { if (over) return; over = true; clearTimeout(idle); place(); const x = pg.offsetWidth * .5, y = bad.offsetTop + bad.offsetHeight / 2; gsap.killTweensOf(o); gsap.timeline({ onUpdate: set }).to(o, { x, y, duration: mine ? .3 : .55, ease: 'build' }).to(o, { r: Math.hypot(pg.offsetWidth, pg.offsetHeight), duration: 1.4, ease: 'build' }, '+=.9').to($('path', ring), { drawSVG: '100%', duration: .7, ease: 'build' }, mine ? .3 : .55); say.textContent = mine ? 'You found it. Twelve chairs at ₹4,500 come to ₹54,000.' : answer; go.textContent = 'Again'; };
    const begin = () => { over = false; go.textContent = 'Show me'; say.textContent = 'One of these lines is wrong. Can you find it?'; gsap.set($('path', ring), { drawSVG: '0%' }); gsap.to(o, { r: R, x: 150, y: 80, duration: .6, onUpdate: set }); t0 = 0; };
    const follow = (e) => { if (over) return; const r = pg.getBoundingClientRect(); xTo(e.clientX - r.left); yTo(e.clientY - r.top); if (!t0) { t0 = 1; idle = setTimeout(() => end(false), 8000); } };
    pg.addEventListener('pointermove', follow); pg.addEventListener('pointerdown', follow); pg.addEventListener('click', (e) => { if (over) return; const r = bad.getBoundingClientRect(); if (e.clientY > r.top && e.clientY < r.bottom) end(true); }); go.addEventListener('click', () => (over ? begin() : end(false)));
    pg.style.touchAction = 'pan-y'; OI.once(pg, begin, 'top 75%');
  })();

  // ---------- W5 what stays with people: signed ----------
  (() => {
    const sec = m('W5'), li = $$('li', sec); const P = ['M4 30C14 6 24 4 24 14S12 38 20 36 40 8 46 12 34 36 42 34 60 14 66 18 58 34 66 32 96 20 160 14', 'M4 24c20-14 30-12 26 0s-20 14-12 14 34-26 42-24-10 20 0 20 24-18 32-16-8 14 2 14 60-10 96-20', 'M6 14c0 20 4 24 10 20S30 8 34 10s-4 24 4 24S56 12 62 14s-6 20 4 18 14-14 22-12 0 12 8 12 40-14 100-10', 'M4 34C20 30 34 6 26 6S14 34 26 34 46 18 52 18s-4 14 4 14 14-12 20-12 0 10 8 10 30-8 50-18', 'M4 20c8-12 20-14 18-4S8 38 18 36 44 6 52 8 40 34 50 34s18-20 26-18-4 16 6 16 18-14 28-12-2 10 8 10 50-8 84-14'];
    li.forEach((l, i) => { l.insertAdjacentHTML('beforeend', `<svg class="sigline" ${OI.NS} viewBox="0 0 200 44" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" aria-hidden="true"><path d="${P[i]}"/></svg>`); l.classList.add('signs'); });
    if (!moving) return; const paths = li.map((l) => $('.sigline path', l)); gsap.set(paths, { drawSVG: '0%' });
    li.forEach((l, i) => { OI.once(l, () => gsap.to(paths[i], { drawSVG: '100%', duration: 1, delay: .35, ease: 'build' }), 'top 84%'); const text = [...l.childNodes]; l.tabIndex = 0; OI.point(l, () => { gsap.fromTo(paths[i], { drawSVG: '0%' }, { drawSVG: '100%', duration: .9, ease: 'build', overwrite: true }); gsap.to(li.filter((o) => o !== l), { opacity: .42, duration: .25, overwrite: 'auto' }); gsap.to(l, { opacity: 1, duration: .25, overwrite: 'auto' }); }, () => gsap.to(li, { opacity: 1, duration: .3, overwrite: 'auto' })); });
  })();

  if (!moving) return;

  // ---------- W1 down the archive ----------
  (() => {
    const sec = m('W1'), img = $('img', sec), h1 = $('h1', sec); const st = stage(img, 2200, 1200); const V = [1079, 699]; delete img.dataset.dark; const lit = OI.light(h1, { now: null });
    const ray = (dx, dy) => `${V[0] + dx * 4000}px ${V[1] + dy * 4000}px`; const TL = ray(-.33, -1), TR = ray(.41, -1), BL = ray(-1.02, 1), BR = ray(1.42, 1), O = `${V[0]}px ${V[1]}px`;
    const B = [[470, 0, 183, 329], [456, 314, 281, 320], [715, 370, 88, 173], [855, 201, 102, 106], [852, 438, 50, 82], [830, 669, 60, 118], [849, 778, 59, 140], [910, 591, 70, 94], [964, 541, 48, 48], [1419, 190, 164, 145], [1531, 264, 251, 291], [1387, 660, 152, 169], [1232, 332, 76, 71], [1199, 559, 88, 64]];
    const dr = B.map((b, i) => pic('archive-d' + (i < 9 ? i + 6 : i - 8), b)); const im = Array.from({ length: 4 }, () => whole(st, 'archive-shut')), man = pic('archive-person', [1097, 674, 61, 196]);
    const veil = make('<div class="veil"></div>'); veil.style.opacity = .82; st.box.append(veil); let safe = gsap.delayedCall(2.5, () => lit && lit.play());
    OI.ready([...dr, ...im, man]).then(() => {
      safe.kill(); const faces = [[TL, BL, [-1, 0], .00036357], [TR, BR, [1, 0], .00027147], [TL, TR, [0, -1], .000115], [BL, BR, [0, 1], .000378]];
      const move = faces.map(([p, q, ax, D], i) => { const w = lay(st, [], `clip-path:polygon(${O},${p},${q})`); const inner = make('<div class="lay"></div>'); inner.style.cssText = 'width:2200px;height:1200px;transform-origin:0 0'; inner.append(im[i]); if (i === 0) inner.append(...dr.slice(0, 9)); if (i === 1) inner.append(...dr.slice(9)); w.append(inner); return [inner, ax, D]; });
      lay(st, [man]); man.style.transformOrigin = `${V[0] - 1097}px ${V[1] - 674}px`; const sun = make('<div class="endlight"></div>'); const l = lay(st, [sun]); sun.style.left = V[0] - 1600 + 'px'; sun.style.top = V[1] - 1600 + 'px';
      const cam = { a: -1.1, b: 0 }; const set = () => { const k = cam.a + cam.b * 2.15; move.forEach(([e, ax, D]) => { e.style.transform = OI.corridor(V[0], V[1], ax, D, k); }); man.style.transform = `scale(${1 / (1 - clamp(k * .066 - cam.b * .1, -1, .8))}) translateY(${-Math.abs(Math.sin(k * 7)) * 1.6}px)`; const g = Math.pow(cam.b, 3.2); sun.style.transform = `scale(${.02 + g * 1.35})`; sun.style.opacity = clamp(cam.b * 2.4); }; set();
      const t = gsap.timeline(); t.to(veil, { opacity: 0, duration: 1.1 }, 0).to(cam, { a: 0, duration: 3, ease: 'power2.out', onUpdate: set }, 0);
      // drawers slide shut, faster and faster, the near ones first
      const order = dr.map((d, i) => [d, i < 9 ? -1 : 1, Math.abs(B[i][0] + B[i][2] / 2 - V[0])]).sort((a, b) => b[2] - a[2]); let at = .35, gap = .3;
      order.forEach(([d, s]) => { t.to(d, { x: s * d.offsetWidth * .34, scaleX: .45, transformOrigin: s < 0 ? '0% 50%' : '100% 50%', duration: .3, ease: 'power2.in' }, at).to(d, { opacity: 0, duration: .16 }, at + .18); at += gap; gap = Math.max(.07, gap * .84); });
      t.call(() => lit && lit.play(), null, at + .1); ScrollTrigger.create({ trigger: sec, start: 'top top', end: 'bottom top', onUpdate: (s) => { cam.b = s.progress; set(); } });
    });
  })();

  // ---------- W3 a day in each department ----------
  (() => {
    const sec = m('W3'), rows = $$('[data-dep]', sec); const F = [['Read', 'Post', 'Reconcile', 'Close'], ['Workings', 'Match', 'Rates', 'Challans'], ['Test', 'Trace', 'Flag', 'Tie out'], ['Salaries', 'Deductions', 'Payslips', 'Returns'], ['Actuals', 'Budget', 'Cash', 'Monthly pack']];
    const data = rows.map((r) => ({ t: $('h3', r).textContent, who: $$('p', r)[1].textContent })); $('.dephead', sec).classList.add('sr'); rows.forEach((r) => { r.dataset.ruled = 1; });
    const ui = make(`<div class="front">${data.map((d, i) => `<div class="col"><div class="shaft"><button type="button" class="cell crown" aria-label="${d.t}. A person: ${d.who}"><svg ${OI.NS} viewBox="0 0 40 122" aria-hidden="true">${OI.man()}</svg><span class="who">${d.who}</span></button>${[...F[i]].reverse().map((f) => `<div class="cell"><span>${f}</span></div>`).join('')}</div><button type="button" class="dep" aria-expanded="false">${d.t}</button></div>`).join('')}</div>`);
    rows[0].before(ui); rows.forEach((r) => r.classList.add('sr')); const cols = $$('.col', ui);
    const open = (c) => { cols.forEach((o) => { const on = o === c; if (o._on === on) return; o._on = on; o.classList.toggle('on', on); $('.dep', o).setAttribute('aria-expanded', on); if (!on) $('.crown', o).classList.remove('lit'); }); };
    cols.forEach((c) => { $$('.cell:not(.crown)', c).reverse().forEach((f, j) => f.style.setProperty('--n', j)); if (!touch) OI.point(c, () => open(c), () => {}); $('.dep', c).addEventListener('click', () => open(phone && c._on ? null : c)); $('.crown', c).addEventListener('click', () => { open(c); $('.crown', c).classList.toggle('lit'); }); });
    OI.once(ui, () => open(cols[0]), 'top 60%');
  })();
});
OI.finish();

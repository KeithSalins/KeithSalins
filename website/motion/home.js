// The homepage. Block names follow the animation brief.
OI.scene(({ $, $$, make, clamp, mix, pic, lay, whole, stage, phone, touch, moving, calm }) => {
  const m = (k) => $(`[data-m="${k}"]`);

  // ---------- H3b, the working day. Also shown finished, without motion ----------
  const day = $('.day');
  if (day) {
    const jobs = ['Matching', 'Posting', 'Chasing', 'Checking'];
    const line = $('.day-line', day);
    const bar = make(`<div class="day-bar">${Array.from({ length: 8 }, (_, i) => (i < 4 ? `<button type="button" class="hr back" aria-label="${jobs[i]}: this hour comes back"><i></i><b></b></button>` : '<span class="hr"><i></i></span>')).join('')}</div>`);
    const says = make('<p class="day-say" aria-live="polite">One working day, in hours. Point at a lit one.</p>'); if (touch) says.textContent = 'One working day, in hours. Tap a lit one.';
    day.prepend(bar); day.append(says); const rest = says.textContent;
    $$('.back', bar).forEach((b, i) => { OI.point(b, () => { says.textContent = jobs[i] + ' left this hour.'; }, () => { says.textContent = rest; }); b.addEventListener('click', () => { says.textContent = jobs[i] + ' left this hour.'; }); });
    const lit = $$('.back b', bar), ink = $$('.back i', bar);
    if (!moving) gsapless(lit, ink); else {
      const n = make('<span class="roll" aria-hidden="true"><span>0<br>1<br>2<br>3<br>4</span></span>'), four = $('[data-four]', line); four.classList.add('sr'); four.after(n); line.firstChild && 0;
      gsap.set(ink, { clipPath: 'inset(0 0 100% 0)' }); gsap.set(lit, { opacity: 0 });
      OI.once(bar, () => {
        const t = gsap.timeline(); t.to(ink, { clipPath: 'inset(0 0 0% 0)', duration: .5, stagger: .28, ease: 'build' });
        lit.forEach((l, i) => t.to(ink[i], { opacity: 0, duration: .35 }, 1.9 + i * .38).to(l, { opacity: 1, duration: .45 }, 1.9 + i * .38).to(n.firstElementChild, { yPercent: -20 * (i + 1), duration: .5 }, 1.9 + i * .38));
      }, 'top 80%');
    }
  }
  function gsapless(lit, ink) { ink.forEach((e) => { e.style.opacity = 0; }); lit.forEach((e) => { e.style.opacity = 1; }); }

  if (!moving) return;

  // ---------- H1 the towers wake up ----------
  (() => {
    const img = $('.towers'), sec = m('H1'); const st = stage(img, 2400, 1500); const layers = ['far', 'left', 'right'];
    const pics = layers.map((n) => whole(st, 'towers-' + n)); const veil = make('<div class="veil"></div>'); veil.style.opacity = .93; st.box.append(veil); delete img.dataset.dark;
    const h1 = $('h1', sec), cta = $('.cta', sec), p = $('p', sec);
    OI.light(h1, { now: true, delay: .4, duration: 1.3 });
    gsap.fromTo([p, cta], { opacity: .3 }, { opacity: 1, duration: .8, delay: 1.2, clearProps: 'opacity' });
    Promise.all([OI.ready(pics), fetch(OI.base + 'images/scenes/windows.json').then((r) => r.json())]).then(([, win]) => {
      const sky = lay(st, [], 'background:linear-gradient(#c7c7c7,#c2c2c2)');
      const svg = {}; const L = {};
      layers.forEach((n, i) => { svg[n] = make(`<svg ${OI.NS} viewBox="0 0 2400 1500" width="2400" height="1500" style="left:0;top:0"></svg>`); L[n] = lay(st, [pics[i], svg[n]], 'transform-origin:52% 46%;will-change:transform'); });
      // about forty lit windows, spread over the towers, and spares to swap with
      const pool = []; layers.forEach((n) => win[n].forEach((q) => pool.push({ n, q, x: (q[0] + q[4]) / 2, y: (q[1] + q[5]) / 2 }))); gsap.utils.shuffle(pool); pool.sort((a, b) => (a.n === 'far') - (b.n === 'far') || 0);
      const near = pool.filter((w) => w.n !== 'far').slice(0, 22), far = pool.filter((w) => w.n === 'far').slice(0, 20); const chosen = gsap.utils.shuffle([...near, ...far]);
      const on = [], offs = pool.filter((w) => !chosen.includes(w)).slice(0, 60);
      const draw = (w) => { if (w.el) return; w.el = document.createElementNS('http://www.w3.org/2000/svg', 'polygon'); w.el.setAttribute('points', w.q.join(' ')); w.el.setAttribute('fill', '#fff'); w.el.style.opacity = 0; svg[w.n].append(w.el); };
      const level = (w) => (w.lv = w.lv || .72 + Math.random() * .2);
      const light = (w, d = .18) => { draw(w); w.on = true; gsap.to(w.el, { opacity: level(w), duration: d, ease: 'power2.out', overwrite: true }); on.push(w); };
      const t = gsap.timeline(); t.to(veil, { opacity: 0, duration: 2, ease: 'power2.inOut' }, .2);
      chosen.forEach((w, i) => t.call(() => light(w), null, .2 + 1.85 * Math.pow(i / chosen.length, .5)));
      // afterwards one goes off and another comes on, for as long as someone is looking
      let call = null; const swap = () => { const a = on.splice(Math.floor(Math.random() * on.length), 1)[0], b = offs.splice(Math.floor(Math.random() * offs.length), 1)[0]; if (a && b) { a.on = false; gsap.to(a.el, { opacity: 0, duration: .25 }); offs.push(a); gsap.delayedCall(.5, () => light(b, .3)); } call = gsap.delayedCall(2 + Math.random() * 2, swap); };
      OI.living(sec, () => { call = gsap.delayedCall(call ? 1.5 : 3.6, swap); }, () => call && call.kill(), { host: st.box, button: false });
      if (!touch) {
        const move = layers.map((n) => ({ x: gsap.quickTo(L[n], 'x', { duration: 1.1, ease: 'light' }), y: gsap.quickTo(L[n], 'y', { duration: 1.1, ease: 'light' }), d: n === 'far' ? 4 : 14 }));
        gsap.set(layers.map((n) => L[n]), { scale: 1.025 });
        OI.pointer(sec, (u, v, e) => {
          move.forEach((q) => { q.x(-(u - .5) * 2 * q.d / st.s); q.y(-(v - .5) * 1.2 * q.d / st.s); });
          const r = st.box.getBoundingClientRect(), px = (e.clientX - r.left - st.x) / st.s, py = (e.clientY - r.top - st.y) / st.s;
          on.forEach((w) => { const g = clamp(1 - Math.hypot(w.x - px, w.y - py) / 330); if (Math.abs(g - (w.g || 0)) > .06) { w.g = g; gsap.to(w.el, { opacity: Math.min(1, level(w) + g * .3), attr: { 'stroke-width': g * 5 }, duration: .3, overwrite: true }); w.el.setAttribute('stroke', '#fff'); } });
        });
      }
      // stepping into the street: the near towers lean in and the sky narrows
      const inner = layers.map((n) => { const g = make('<div class="lay"></div>'); g.style.cssText = `width:2400px;height:1500px!important;transform-origin:${n === 'left' ? '0% 100%' : n === 'right' ? '100% 100%' : '52% 40%'}`; g.append(...L[n].childNodes); L[n].append(g); return g; });
      gsap.timeline({ scrollTrigger: { trigger: sec, start: 'top top', end: 'bottom top', scrub: true }, defaults: { ease: 'none' } })
        .to(inner[1], { x: 120, rotation: 2.4, scale: 1.09 }, 0).to(inner[2], { x: -120, rotation: -2.4, scale: 1.09 }, 0).to(inner[0], { scale: 1.06 }, 0).to(sky, { opacity: .82 }, 0);
    }).catch(() => gsap.to(veil, { opacity: 0, duration: 1 }));
  })();

  // ---------- H2 the sentence that fills in, and the crowd ----------
  (() => {
    const sec = m('H2'), p = $('p', sec); const N = phone ? 26 : 84; sec.style.position = 'relative';
    const strip = make('<div class="crowd" aria-hidden="true"></div>'); sec.append(strip); const men = [];
    const seat = [50, 47, 53, 44, 57]; for (let i = 0; i < N; i++) {
      const back = i > 4 && i % 3 === 0; const x = i < 5 ? seat[i] : (i * 61.8 + 7) % 98 + 1; const h = (phone ? 38 : 50) + (i * 37 % 9) - (back ? 9 : 0);
      const s = make(`<svg ${OI.NS} viewBox="0 0 40 122" height="${h}" style="left:${x}%;z-index:${back ? 0 : 1};color:${back ? '#9a9a9a' : '#111'}">${OI.man()}</svg>`); strip.append(s); men.push(s);
    }
    gsap.set(men, { opacity: 0, y: 8 }); let shown = 0, a = -1, b = -1;
    OI.fill(p, { figures: (k, words) => {
      if (a < 0) { a = words.findIndex((w) => /adding/.test(w.textContent)); b = words.findIndex((w) => /won.t/.test(w.textContent)); }
      const i = Math.ceil(k * words.length) - 1; const want = i < a ? 0 : i === a ? 1 : i === a + 1 ? 5 : Math.round(mix(5, N, clamp((i - a - 1) / (b - a - 1))));
      if (want > shown) { gsap.to(men.slice(shown, want), { opacity: 1, y: 0, duration: .4, stagger: .012 }); shown = want; }
    } });
  })();

  // ---------- H3a walking in together ----------
  (() => {
    const img = m('H3a'); const st = stage(img, 2200, 1240);
    OI.near(st.box, () => {
      const a = whole(st, 'door-open'), b = whole(st, 'door-open'), men = pic('door-people', [633, 857, 327, 250]);
      OI.ready([a, b, men]).then(() => {
        lay(st, [a]); const dark = lay(st, [], 'background:#000'); const light = lay(st, [b]); const who = lay(st, [men]); men.style.transformOrigin = '300px 178px';
        OI.scrub(st.box, (p) => {
          const o = clamp(p * 1.12); const e = o * o * (3 - 2 * o); const xl = mix(1074, 780, e);
          dark.style.opacity = .95 * Math.pow(1 - e, 1.4);
          light.style.clipPath = e > .985 ? 'none' : `polygon(${xl}px 326px,1090px 326px,1090px 1034px,226px 1252px,${mix(200, -90, e)}px ${mix(1252, 1176, e)}px,${xl}px 1034px)`;
          const w = clamp((p - .3) / .7); men.style.opacity = clamp(w * 6); men.style.transform = `translate(${mix(26, 0, w)}px,${mix(6, 0, w) - Math.abs(Math.sin(w * 15)) * 2.5 * (w < 1)}px) scale(${mix(.3, 1, w)})`;
        }, 'top 78%', 'center 46%');
        gsap.set(who, { force3D: true });
      });
    });
  })();

  // ---------- H3b the stair ----------
  OI.sweep(OI.stair(m('H3b')).box);

  // ---------- H3c the long hall. You walk, and the end stays where it is ----------
  (() => {
    const st = stage(m('H3c'), 2200, 1240); const V = [1171, 801], D = { l: .000281, r: .0006, t: .000212, b: .00168 };
    const ray = (dx, dy) => `${V[0] + dx * 26}px ${V[1] + dy * 26}px`; const TL = ray(-100, -134), BL = ray(-100, 17), TR = ray(47, -134), BR = ray(47, 17), O = `${V[0]}px ${V[1]}px`;
    OI.sweep(st.box);
    OI.near(st.box, () => {
      const im = Array.from({ length: 4 }, () => whole(st, 'hall-empty')), man = pic('hall-person', [978, 790, 52, 122]);
      OI.ready([...im, man]).then(() => {
        [[TL, BL], [TR, BR], [TL, TR], [BL, BR]].forEach(([p, q], i) => { lay(st, [im[i]], `clip-path:polygon(${O},${p},${q})`); im[i].style.transformOrigin = '0 0'; }); lay(st, [man]);
        const ax = [[-1, 0, D.l], [1, 0, D.r], [0, -1, D.t], [0, 1, D.b]];
        OI.scrub(st.box, (p) => { const k = p * .96; im.forEach((e, i) => { e.style.transform = OI.corridor(V[0], V[1], ax[i], ax[i][2], k); }); const f = 1 / (1 - (p * .5 - .1) * .17); man.style.transformOrigin = `${V[0] - 978}px ${V[1] - 790}px`; man.style.transform = `scale(${f}) translateY(${-Math.abs(Math.sin(p * 22)) * 1.6}px)`; });
      });
    });
  })();

  // ---------- H4 building on top ----------
  (() => {
    const sec = m('H4'), grid = $('.stays', sec), img = $('.model img', sec); const st = stage(img, 1700, 1700);
    const F = [[503, 734, 711, 100], [503, 610, 711, 142], [503, 483, 711, 154], [503, 357, 711, 166], [503, 233, 711, 176], [503, 108, 711, 189]];
    const win = (x0, x1, y0, y1) => { const r = (x1 - x0) / 2; return `M${x0} ${y1}V${y0 + r}A${r} ${r} 0 0 1 ${x1} ${y0 + r}V${y1}Z`; };
    const marks = [
      win(683, 750, 1183, 1352),
      [[389, 432, 1018, 1132], [487, 531, 1020, 1136], [588, 633, 1021, 1141], [692, 738, 1023, 1145], [800, 847, 1026, 1150], [914, 963, 1028, 1155], [1030, 1082, 1032, 1163]].map((a) => win(...a)).join(''),
      'M640 1440C640 1370 660 1346 686 1346S732 1370 732 1440Z',
      'M314 872L1139 878L1378 872L1370 888L1141 898L350 888Z',
      'M742 1392c18-26 32-40 38-30s-20 44-10 42 26-44 36-42-14 36-4 36 22-32 34-30-8 28 4 28 34-22 74-26',
    ];
    const left = $$('.left li', sec), right = $$('.right li', sec), arms = $$('.model > div[aria-hidden]:not(.scene)', sec);
    const lines = make(`<svg ${OI.NS} viewBox="0 0 1700 1700" width="1700" height="1700" fill="none" stroke="#000" stroke-width="6" stroke-linecap="round" stroke-linejoin="round">${marks.map((d) => `<path d="${d}"/>`).join('')}</svg>`);
    const tick = (li) => { const t = make(`<svg class="tick" ${OI.NS} viewBox="0 0 22 18" width="20" height="16" aria-hidden="true"><path d="M2 10l6 6L20 2" fill="none" stroke="currentColor" stroke-width="1.8"/></svg>`); li.append(t); return $('path', t); };
    left.concat(right).forEach((li) => { li.dataset.ruled = 1; li.classList.add('stay-li'); });
    const base = whole(st, 'ext-base'), floors = F.map((b, i) => pic('ext-floor' + (i + 1), b)), glow = F.map((b, i) => pic('ext-floor' + (i + 1), b, 'lit-floor'));
    OI.near(sec, () => OI.ready([base, ...floors]).then(() => {
      img.style.visibility = 'hidden'; lay(st, [base]); const shade = make('<i class="puff"></i>'); const L = lay(st, [shade, ...floors, ...glow]); lay(st, [lines]);
      const P = $$('path', lines), ticks = right.map(tick); gsap.set(P, { drawSVG: '0%' }); gsap.set(ticks, { drawSVG: '0%' }); gsap.set(floors, { y: -900, opacity: 0 }); gsap.set(arms, { opacity: 0 }); gsap.set(left, { opacity: .32 }); gsap.set(right, { opacity: .32 }); gsap.set(shade, { opacity: 0 });
      const tl = gsap.timeline({ defaults: { ease: 'none' } });
      left.forEach((li, i) => { tl.to(li, { opacity: 1, duration: .3 }, i * .55).to(P[i], { drawSVG: '100%', duration: .5 }, i * .55).to(P[i], { opacity: .0, duration: .3 }, i * .55 + .75); });
      tl.to(arms[0], { opacity: 1, duration: .3 }, 2.8);
      floors.forEach((f, i) => { const at = 3.1 + i; tl.to(f, { opacity: 1, duration: .2 }, at).to(f, { y: 0, duration: .72, ease: 'power2.in' }, at).to(f, { y: -4 / st.s, duration: .06 }, at + .72).to(f, { y: 0, duration: .08 }, at + .78)
        .set(shade, { y: F[i][1] + F[i][3] - 24 }, at + .7).fromTo(shade, { opacity: 0, scaleX: .9 }, { opacity: .5, scaleX: 1.04, duration: .08, immediateRender: false }, at + .72).to(shade, { opacity: 0, duration: .24 }, at + .8)
        .to(right[i], { opacity: 1, duration: .2 }, at + .74).to(ticks[i], { drawSVG: '100%', duration: .22 }, at + .76); });
      if (arms[1]) tl.to(arms[1], { opacity: 1, duration: .3 }, 9.2); tl.to({}, { duration: .35 });
      if (phone) { tl.timeScale(2.6).pause(); OI.once(st.box, () => tl.play(), 'top 55%'); }
      else { ScrollTrigger.create({ trigger: grid, start: () => (grid.offsetHeight < innerHeight - 40 ? 'center center' : 'bottom bottom'), end: () => '+=' + innerHeight * 1.5, pin: true, scrub: .4, animation: tl, anticipatePin: 1, invalidateOnRefresh: true, refreshPriority: 2 }); ScrollTrigger.sort(); ScrollTrigger.refresh(); }
      const show = (i) => glow.forEach((g, j) => gsap.to(g, { opacity: j === i && tl.progress() > .985 ? 1 : 0, duration: .3 }));
      right.forEach((li, i) => { li.tabIndex = 0; OI.point(li, () => show(i), () => show(-1)); li.addEventListener('click', () => show(i)); });
    }));
  })();

  // ---------- H5 three small worlds ----------
  (() => {
    const cards = $$('[data-m="H5"]'); const plays = {};
    // the stair turns and draws you up. Scaled so the turning picture always covers its frame
    plays.spiral = (img) => { const st = stage(img, 1100, 1500); const im = new Image(); im.src = img.src; im.style.cssText = 'width:1100px;height:1500px!important;transform-origin:49.6% 50.6%'; lay(st, [im]); const o = { p: 0 }; const set = () => { const a = o.p * .75; const r = st.h / st.w; im.style.transform = `rotate(${a}rad) scale(${(Math.cos(a) + Math.max(r, .66) * Math.sin(a)) * (1 + o.p * .22)})`; }; return [st, gsap.to(o, { p: 1, duration: 2.4, ease: 'build', paused: true, onUpdate: set })]; };
    // the sun's disc crosses the coffers
    plays.dome = (img) => {
      const st = stage(img, 1100, 1500); const im = new Image(); im.src = img.src; im.style.cssText = 'width:1100px;height:1500px!important;filter:brightness(2.3) contrast(1.08)'; const disc = make('<div class="disc"></div>'); disc.append(im); const L = lay(st, [disc]); L.style.opacity = 0; const o = { p: 0 };
      const set = () => { const a = mix(2.75, .35, o.p); const x = 552 + Math.cos(a) * 395 - 190, y = 664 + Math.sin(a) * 330 - 170; disc.style.transform = `translate(${x}px,${y}px)`; im.style.transform = `translate(${-x}px,${-y}px)`; L.style.opacity = clamp(o.p * 7) ; }; set();
      return [st, gsap.to(o, { p: 1, duration: 2.8, ease: 'power1.inOut', paused: true, onUpdate: set })];
    };
    // square frames that twist one after another. Each frame is the picture clipped to its own square, inside the one before
    plays.twist = (img) => {
      const st = stage(img, 1100, 1500), cx = 550, cy = 747.7; const ang = [0, 0, 0, 1.5, 3.5, 5.4, 8, 11, 14, 17, 20, 23, 26.5, 30, 33.4, 37.5, 42.2, 47.4, 52, 57]; const im = whole(st, 'twist-empty'); let host = lay(st, [im]); const rings = [];
      for (let n = 3; n < ang.length; n++) { const h = 1.6897 / (.001938 + .00057 * n) / 2, a = ang[n] * Math.PI / 180; const pt = [[-h, -h], [h, -h], [h, h], [-h, h]].map(([x, y]) => `${(cx + x * Math.cos(a) - y * Math.sin(a)).toFixed(1)}px ${(cy + x * Math.sin(a) + y * Math.cos(a)).toFixed(1)}px`); const d = make('<div class="lay"></div>'); d.style.cssText = `width:1100px;height:1500px!important;transform-origin:${cx}px ${cy}px;clip-path:polygon(${pt.join(',')})`; d.append(whole(st, 'twist-empty')); host.append(d); rings.push([d, -(ang[n] - ang[n - 1])]); host = d; }
      const path = lay(st, [whole(st, 'twist-empty')], 'clip-path:polygon(545px 806px,563px 806px,600px 868px,700px 1090px,858px 1418px,905px 1502px,196px 1502px,398px 1100px,516px 823px)'); const man = pic('twist-person', [536, 744, 54, 164]); lay(st, [man]); man.style.transformOrigin = `${cx - 536}px 30px`; path.style.zIndex = 1; man.parentElement.style.zIndex = 2;
      const o = { p: 0 }; const set = () => { rings.forEach(([d, a], i) => { const t = clamp(o.p * 2.1 - i / rings.length * 1.1); d.style.transform = `rotate(${a * (1 - t * t * (3 - 2 * t))}deg)`; }); man.style.transform = `scale(${mix(1, .8, o.p)}) translateY(${-Math.abs(Math.sin(o.p * 13)) * 1.5}px)`; };
      // at rest you see the finished passage. Point at it and it squares up, then twists again
      const tl = gsap.timeline({ paused: true }).fromTo(o, { p: 1 }, { p: 0, duration: .5, ease: 'build', onUpdate: set, immediateRender: false }).to(o, { p: 1, duration: 2.3, ease: 'none', onUpdate: set }); o.p = 1; set(); return [st, tl];
    };
    const list = cards.map((c) => { const img = $('img', c); const name = c.dataset.world; const entry = { c }; const src = new Image(); src.src = img.currentSrc || img.src; entry.setup = OI.ready([src]).then(() => { const [st, tl] = plays[name](img); entry.st = st; entry.tl = tl; if (!touch) OI.sweep(st.box); }); return entry; });
    list.forEach((e) => {
      e.c.tabIndex = -1; const others = list.filter((o) => o !== e);
      if (touch) { ScrollTrigger.create({ trigger: e.c, start: 'top 45%', once: true, onEnter: () => e.setup.then(() => e.tl.play()) }); return; }
      const on = () => e.setup.then(() => { if (e.st) { e.tl.timeScale(1).play(); gsap.to(others.map((o) => o.c), { opacity: .6, duration: .4 }); gsap.to(e.c, { opacity: 1, duration: .4 }); } });
      const off = () => e.setup.then(() => { e.tl.timeScale(1.7).reverse(); gsap.to(list.map((o) => o.c), { opacity: 1, duration: .4 }); });
      e.c.tabIndex = 0; OI.point(e.c, on, off);
    });
  })();

  // ---------- H6 the live ledger ----------
  (() => {
    const sec = m('H6'), table = $('[data-ledger]', sec);
    const sets = {
      Bookkeeping: { rows: [['Bank line, 4 Oct', 'Bill KL/2291', '₹2,40,000'], ['Bank line, 6 Oct', 'Receipt 0418', '₹86,200'], ['Card, 7 Oct', 'Bill 7731, courier', '₹3,150'], ['Bank line, 8 Oct', 'Sales invoice 219', '₹1,12,000'], ['UPI, 9 Oct', 'Bill 118, stationery', '₹4,870'], ['Bank line, 11 Oct', 'Rent agreement', '₹1,50,000'], ['Bank line, 13 Oct', 'Bill 3027, power', '₹3,12,500']], asks: [['Meridian Interiors', '₹1,80,000', 'Design fee or building contract?', 'Design fee', 'Contract'], ['Cash, 12 Oct', '₹18,000', 'Staff advance or site expense?', 'Advance', 'Expense'], ['Laptop, 14 Oct', '₹74,000', 'Asset or expense?', 'Asset', 'Expense']] },
      'Tax filings': { rows: [['GSTR-2B, line 14', 'Purchase 0914', '₹21,600'], ['TDS, 194C', 'Challan 7 Oct', '₹4,800'], ['GSTR-2B, line 15', 'Purchase 0921', '₹9,340'], ['TDS, 194-I', 'Challan 7 Oct', '₹15,000'], ['Output tax, Sept', 'Sales register', '₹3,06,120'], ['Credit note 12', 'Invoice 188', '₹6,480']], asks: [['Club membership', '₹32,000', 'Claim the credit, or leave it out?', 'Leave it out', 'Claim it'], ['Suresh & Rao LLP', '₹95,000', 'Paid three days late. Pay the interest now?', 'Pay now', 'Hold']] },
      'Audit prep': { rows: [['Voucher 611', 'Invoice KL/2291', 'Traced'], ['Voucher 612', 'Goods note 88', 'Traced'], ['Voucher 613', 'Bank line, 6 Oct', 'Traced'], ['Voucher 614', 'Approval, 5 Oct', 'Traced'], ['Voucher 615', 'Contract, clause 4', 'Traced'], ['Voucher 616', 'Invoice 7731', 'Traced']], asks: [['Voucher 624', '₹1,80,000', 'Does this one go in the audit note?', 'Yes, include it', 'Not material'], ['Journal 77', '₹41,500', 'Posted on a Sunday. Ask the client?', 'Ask', 'Explained']] },
      'Sign-off': { rows: [], asks: [['GSTR-3B, October', 'Ready', 'Checked and ready. Will you sign it?', 'Sign', 'Send back'], ['TDS return, quarter 2', 'Ready', 'Checked and ready. Will you sign it?', 'Sign', 'Send back'], ['October close', 'Ready', 'Checked and ready. Will you sign it?', 'Sign', 'Send back']] },
    };
    const names = Object.keys(sets);
    const ui = make(`<div class="ledger"><div class="tabs" role="tablist" aria-label="What comes through the ledger">${names.map((n, i) => `<button type="button" role="tab" id="lt${i}" aria-controls="lp" aria-selected="${!i}" tabindex="${i ? -1 : 0}">${n}</button>`).join('')}</div><div class="lgrid" id="lp" role="tabpanel" aria-labelledby="lt0"><div class="lmain"><p class="lhead"><span>Done</span><span class="count">0</span></p><div class="lview"><div class="llist"></div></div></div><div class="lyours"><p class="lhead"><span>Yours</span></p><div class="lcard-at" aria-live="polite"><p class="lquiet">Nothing needs you right now.</p></div></div></div><p class="lnote">Sample entries, for illustration.</p></div>`);
    table.before(ui); table.classList.add('sr'); sec.style.position = 'relative';
    const list = $('.llist', ui), count = $('.count', ui), at = $('.lcard-at', ui), quiet = $('.lquiet', ui), tabs = $$('[role=tab]', ui);
    let name = names[0], i = 0, q = 0, since = 0, done = 0, call = null, card = null, running = false, waiting = false; const MAX = phone ? 5 : 7;
    const sign = `<svg class="sig" ${OI.NS} viewBox="0 0 150 46" width="150" height="46" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" aria-hidden="true"><path d="M6 34C16 8 27 2 28 12S14 40 22 36s18-28 24-26-10 24-2 24 14-20 22-19-6 18 2 18 12-14 19-13-3 13 4 13 26-12 54-16"/></svg>`;
    const later = (s, f) => { if (call) call.kill(); call = gsap.delayedCall(s, f); if (!running) call.pause(); };
    const push = (html, cls = '') => {
      const r = make(`<div class="lrow ${cls}">${html}</div>`); list.append(r); const h = r.offsetHeight; gsap.fromTo(list, { y: h }, { y: 0, duration: .5 }); gsap.fromTo(r, { opacity: .2 }, { opacity: 1, duration: .4 });
      const rows = [...list.children]; rows.forEach((e, j) => { const age = rows.length - 1 - j; gsap.to(e, { opacity: age === 0 ? 1 : age > MAX - 2 ? .22 : .62, duration: .4, overwrite: 'auto' }); }); while (list.children.length > MAX) list.firstElementChild.remove(); return r;
    };
    const total = () => { done++; count.textContent = done; };
    const next = () => {
      const s = sets[name]; if (!s.rows.length || since >= 5) { since = 0; return ask(s.asks[q++ % s.asks.length]); }
      const e = s.rows[i++ % s.rows.length]; since++; const r = push(`<span>${e[0]}</span><i class="join"></i><span>${e[1]}</span><b>${e[2]}</b><svg class="tick" ${OI.NS} viewBox="0 0 22 18" width="18" height="15" aria-hidden="true"><path d="M2 10l6 6L20 2" fill="none" stroke="currentColor" stroke-width="1.8"/></svg>`);
      gsap.fromTo($('.join', r), { scaleX: 0 }, { scaleX: 1, duration: .4, delay: .25, ease: 'build' }); gsap.fromTo($('path', r), { drawSVG: '0%' }, { drawSVG: '100%', duration: .25, delay: .6, onComplete: total }); later(.9, next);
    };
    const ask = (a) => {
      waiting = true; const only = name === 'Sign-off'; const r = push(`<span>${a[0]}</span><i class="join dot"></i><span>${only ? 'Waiting for you' : 'No clear match'}</span><b>${a[1]}</b><span></span>`, 'stop');
      card = make(`<div class="lcard"><p class="lsm">${a[0]}, ${a[1]}</p><p class="lq">${a[2]}</p><div class="lbtn"><button type="button" class="plain">${a[3]}</button><button type="button" class="plain">${a[4]}</button></div><div class="lsign"></div></div>`); const mine = card;
      gsap.to(quiet, { opacity: 0, duration: .2 }); at.append(card); gsap.fromTo(card, { x: phone ? 0 : -at.offsetWidth * .5, y: phone ? -30 : 0, opacity: 0 }, { x: 0, y: 0, opacity: 1, duration: .6, delay: .25 });
      const btn = $$('button', card); let gone = false; const answer = (k, auto) => {
        if (gone || mine !== card) return; gone = true; if (call) call.kill(); const said = a[3 + k]; btn.forEach((b, j) => { b.disabled = true; b.setAttribute('aria-pressed', j === k); }); const w = $('.lsign', card); const back = said === 'Send back';
        w.innerHTML = back ? '<span>Sent back</span>' : sign + `<span>${auto ? 'Signed, for illustration' : 'Signed'}</span>`; if (!back) gsap.fromTo($('path', w), { drawSVG: '0%' }, { drawSVG: '100%', duration: .7, ease: 'build' });
        later(1.25, () => { gsap.to(mine, { x: phone ? 0 : -60, opacity: 0, duration: .35, onComplete: () => mine.remove() }); gsap.to(quiet, { opacity: 1, duration: .3, delay: .3 }); if (r.isConnected) { r.classList.remove('stop'); $('.join', r).classList.remove('dot'); r.children[2].textContent = said; } if (!back) total(); card = null; waiting = false; later(.7, next); });
      };
      btn.forEach((b, k) => b.addEventListener('click', () => answer(k)));
      if (!only) { const idle = () => { if (card === mine && (mine.matches(':hover') || mine.contains(document.activeElement))) return later(2, idle); answer(0, true); }; later(4, idle); } else if (call) { call.kill(); call = null; }
    };
    const choose = (n) => { name = n; i = 0; q = 0; since = n === 'Bookkeeping' ? 0 : 2; waiting = false; if (card) { card.remove(); card = null; } gsap.set(quiet, { opacity: 1 }); list.textContent = ''; done = 0; count.textContent = 0; tabs.forEach((t, j) => { const on = names[j] === n; t.setAttribute('aria-selected', on); t.tabIndex = on ? 0 : -1; if (on) $('#lp', ui).setAttribute('aria-labelledby', t.id); }); later(.25, next); };
    tabs.forEach((t, j) => { t.addEventListener('click', () => choose(names[j])); t.addEventListener('keydown', (e) => { const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (!d) return; e.preventDefault(); const k = (j + d + names.length) % names.length; tabs[k].focus(); choose(names[k]); }); });
    later(.3, next); const ctl = OI.living(ui, () => { running = true; if (call) call.resume(); }, () => { running = false; if (call) call.pause(); }, { host: $('.lnote', ui) }); ctl.button.classList.add('inline');
  })();

  // ---------- H7 the city gets drawn ----------
  (() => {
    const sec = m('H7'), img = $('.city', sec); const st = stage(img, 2400, 1170); const plan = make(OI.city.plan()); const K = phone ? .5 : .7;
    const cv = document.createElement('canvas'); cv.width = 2400 * K; cv.height = 1170 * K; cv.style.cssText = 'left:0;top:0;width:2400px;height:1170px'; const c = cv.getContext('2d'); const mk = document.createElement('canvas'); mk.width = 800; mk.height = 390; const g = mk.getContext('2d'); g.lineCap = 'round'; g.lineJoin = 'round'; g.setTransform(1 / 3, 0, 0, 1 / 3, 0, 0);
    // hatching strokes in the order a hand would work: the water, the domed building, then outward
    const strokes = []; const hatch = (x0, x1, y0, y1, w, t0, t1, up) => { const n = Math.max(2, Math.ceil((x1 - x0) / (w * .62))); const pts = []; for (let k = 0; k <= n; k++) { const x = x0 + (x1 - x0) * k / n; pts.push(k % 2 === (up ? 1 : 0) ? [x + 40, y0] : [x - 40, y1]); } strokes.push({ pts, w, t0, t1 }); };
    strokes.push({ pts: [[-60, 1010], [2460, 1010]], w: 130, t0: 0, t1: .16 }, { pts: [[2460, 1090], [-60, 1090]], w: 130, t0: .1, t1: .24 }, { pts: [[-60, 1150], [2460, 1150]], w: 110, t0: .17, t1: .3 });
    hatch(480, 1440, 420, 960, 96, .2, .56); for (let k = 0; k < 5; k++) { const w = 200; hatch(1440 + k * w, 1440 + (k + 1) * w, 0, 960, 92, .46 + k * .095, .62 + k * .095, 1); if (k < 3) hatch(480 - k * w, 480 - (k + 1) * w, 0, 960, 92, .46 + k * .13, .66 + k * .13, 1); } hatch(480, 1440, 0, 440, 100, .52, .86);
    let frame = 0; const src = new Image(); src.src = img.currentSrc || img.src;
    const paint = (p) => {
      strokes.forEach((s) => { const e = clamp((p - s.t0) / (s.t1 - s.t0)); if (!e || s.done) return; const n = (s.pts.length - 1) * e, k = Math.floor(n); g.lineWidth = s.w; g.beginPath(); g.moveTo(...s.pts[Math.max(0, (s.k || 0) - 1)]); for (let j = Math.max(1, s.k || 0); j <= k; j++) g.lineTo(...s.pts[j]); if (k < s.pts.length - 1) g.lineTo(mix(s.pts[k][0], s.pts[k + 1][0], n - k), mix(s.pts[k][1], s.pts[k + 1][1], n - k)); g.stroke(); s.k = k; if (e >= 1) s.done = 1; });
      c.globalCompositeOperation = 'source-over'; c.clearRect(0, 0, cv.width, cv.height); c.drawImage(mk, 0, 0, cv.width, cv.height); c.globalCompositeOperation = 'source-in'; c.drawImage(src, 0, 0, cv.width, cv.height);
    };
    const front = whole(st, 'city-front'); const gf = $('.gf', plan), plot = $('.plot', plan), ground = $('.ground', plan), fl = $$('.fl', plan), lamps = $('.gfw', plan);
    gsap.set(gf, { opacity: 0 }); gsap.set([plot, ground], { opacity: 0 }); gsap.set(fl, { opacity: 0 });
    OI.near(st.box, () => OI.ready([src, front]).then(() => {
      img.style.opacity = .1; lay(st, [cv]); const over = lay(st, [plan, front]); front.style.opacity = 0;
      ScrollTrigger.create({ trigger: st.box, start: 'top 62%', once: true, onEnter: () => {
        const o = { p: 0 }; const T = phone ? 1.8 : 3; gsap.timeline().to(o, { p: 1, duration: T, ease: 'none', onUpdate: () => { if (frame++ % 2 === 0 || o.p === 1) paint(o.p); } }).call(() => { img.style.opacity = 1; cv.remove(); front.style.opacity = 1; }).to(gf, { opacity: 1, duration: .7 }).to([ground, plot], { opacity: 1, duration: .5 }, '-=.2');
        if (phone) gsap.to(st.box, { x: -14, duration: 6, delay: T, ease: 'sine.inOut', yoyo: true, repeat: 1 });
      } });
      const [godfrey, yours] = $$('[data-row]', sec);
      OI.point(godfrey, () => gsap.to(lamps, { opacity: 1, duration: .5 }), () => gsap.to(lamps, { opacity: 0, duration: .4 }));
      OI.point(yours, () => gsap.to(fl, { opacity: 1, duration: .12, stagger: .11, overwrite: true }), () => gsap.to(fl, { opacity: 0, duration: .1, stagger: { each: .05, from: 'end' }, overwrite: true }));
    }));
    OI.read($('blockquote', sec), 2.4);
  })();

  // ---------- H8 someone is home ----------
  (() => { const sec = m('H8'); const st = OI.pavilion($('img', sec), { host: sec }); const b = $('.cta', sec); OI.point(b, () => st.invite(true), () => st.invite(false)); })();
});
OI.finish();

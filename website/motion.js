// Shared motion. Three moves only: light arrives, things are built, a ring turns.
// Needs gsap, ScrollTrigger, SplitText, DrawSVG and Lenis from /vendor.
(() => {
  const root = document.documentElement;
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const ok = !!(window.gsap && window.ScrollTrigger && window.SplitText);
  const $ = (s, c = document) => c.querySelector(s);
  const $$ = (s, c = document) => [...c.querySelectorAll(s)];
  const top = $('#top');
  const phone = matchMedia('(max-width: 820px)').matches;
  const touch = matchMedia('(hover: none)').matches;
  const base = (document.currentScript ? document.currentScript.src : '').replace(/motion\.js.*$/, '');
  const LIGHT = 'light', BUILD = 'build';
  const make = (html) => { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstElementChild; };
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const mix = (a, b, t) => a + (b - a) * t;
  const store = (k, v) => { try { if (v === undefined) return sessionStorage.getItem(k); if (v === null) sessionStorage.removeItem(k); else sessionStorage.setItem(k, v); } catch (e) { return null; } };
  const OI = window.OI = { $, $$, top, calm, ok, moving: ok && !calm, phone, touch, base, make, clamp, mix, store, scenes: [] };

  if (ok) {
    gsap.registerPlugin(ScrollTrigger, SplitText);
    if (window.DrawSVGPlugin) gsap.registerPlugin(DrawSVGPlugin);
    // the two curves used everywhere, as real cubic beziers
    const bez = (x1, y1, x2, y2) => (x) => {
      if (x <= 0 || x >= 1) return x <= 0 ? 0 : 1;
      let a = 0, b = 1, t = x;
      for (let i = 0; i < 22; i++) { const v = 3 * (1 - t) * (1 - t) * t * x1 + 3 * (1 - t) * t * t * x2 + t * t * t; if (Math.abs(v - x) < 1e-4) break; if (v < x) a = t; else b = t; t = (a + b) / 2; }
      return 3 * (1 - t) * (1 - t) * t * y1 + 3 * (1 - t) * t * t * y2 + t * t * t;
    };
    gsap.registerEase(LIGHT, bez(.22, 1, .36, 1));
    gsap.registerEase(BUILD, bez(.65, 0, .35, 1));
    gsap.defaults({ ease: LIGHT, duration: .8 });
    ScrollTrigger.config({ ignoreMobileResize: true });
  }

  // ---------- helpers used by the scenes ----------
  // runs once, the first time el comes into view
  OI.once = (el, fn, start = 'top 82%') => ScrollTrigger.create({ trigger: el, start, once: true, onEnter: () => fn(el) });
  // 0 to 1 while el crosses the screen
  OI.scrub = (el, fn, start = 'top bottom', end = 'bottom top') => ScrollTrigger.create({ trigger: el, start, end, onUpdate: (s) => fn(s.progress), onRefresh: (s) => fn(s.progress) });
  // loads the pictures of a scene when it is one screen away
  OI.near = (el, fn) => { const io = new IntersectionObserver((es) => { if (es.some((e) => e.isIntersecting)) { io.disconnect(); fn(); } }, { rootMargin: '100% 0px' }); io.observe(el); };
  OI.pic = (name, box, cls = '') => {
    const i = new Image(); i.alt = ''; i.decoding = 'async'; i.className = cls; i.src = OI.base + 'images/scenes/' + name + '.webp';
    if (box) i.style.cssText = `left:${box[0]}px;top:${box[1]}px;width:${box[2]}px;height:${box[3]}px!important`;
    return i;
  };
  OI.ready = (imgs) => Promise.all(imgs.map((i) => (i.decode ? i.decode().catch(() => {}) : Promise.resolve())));
  // wraps a picture and lays a stage over it that uses the picture's own pixels as its units
  OI.stage = (img, W, H, keep) => {
    const abs = getComputedStyle(img).position === 'absolute';
    const box = make(`<div class="scene${abs ? ' fill' : ''}"></div>`);
    img.replaceWith(box); box.append(img);
    const st = make('<div class="stage" aria-hidden="true"></div>'); st.style.width = W + 'px'; st.style.height = H + 'px'; box.append(st);
    const api = { box, st, img, W, H, s: 1, x: 0, y: 0, on: [] };
    const fit = () => {
      const w = img.offsetWidth, h = img.offsetHeight; if (!w || !h) return;
      const p = getComputedStyle(img).objectPosition.split(' ').map(parseFloat); const s = Math.max(w / W, h / H);
      Object.assign(api, { s, w, h, x: (w - W * s) * p[0] / 100 + img.offsetLeft, y: (h - H * s) * p[1] / 100 + img.offsetTop });
      st.style.transform = `translate(${api.x}px,${api.y}px) scale(${s})`; api.on.forEach((f) => f());
    };
    new ResizeObserver(fit).observe(img); if (!img.complete) img.addEventListener('load', fit); fit(); api.fit = fit;
    return api;
  };
  // the 28 degree light that brings a picture from 35% to full
  OI.sweep = (box, opt = {}) => {
    const s = make('<div class="sweep" aria-hidden="true"></div>'); box.append(s);
    return gsap.to(s, { xPercent: 105, duration: opt.duration || 1.6, ease: LIGHT, scrollTrigger: opt.now ? undefined : { trigger: box, start: '25% bottom', once: true }, onComplete: () => s.remove() });
  };
  // S3 for a picture with no scene of its own
  OI.sun = (img) => {
    const st = OI.stage(img, 100, 100); st.st.remove(); OI.sweep(st.box);
    if (!phone) { gsap.set(img, { scale: 1.07 }); gsap.fromTo(img, { yPercent: -3 }, { yPercent: 3, ease: 'none', scrollTrigger: { trigger: st.box, start: 'top bottom', end: 'bottom top', scrub: true } }); }
  };
  // A loop that stops off screen, in a hidden tab, and when someone presses Pause.
  OI.living = (el, play, pause, { button = true, host = el, on = false } = {}) => {
    let seen = false, held = false, run = null;
    const set = () => { const go = seen && !held && !document.hidden; if (go === run) return; run = go; el.classList.toggle('held', !go); (go ? play : pause)(); };
    new IntersectionObserver((e) => { seen = e[e.length - 1].isIntersecting; set(); }).observe(el);
    document.addEventListener('visibilitychange', set);
    let b = null;
    if (button) { b = make('<button type="button" class="pause">Pause</button>'); b.addEventListener('click', () => { held = !held; b.textContent = held ? 'Play' : 'Pause'; set(); }); host.append(b); }
    return { get held() { return held; }, button: b };
  };
  OI.pointer = (el, fn, leave) => { if (touch) return; el.addEventListener('pointermove', (e) => { const r = el.getBoundingClientRect(); fn((e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height, e); }); if (leave) el.addEventListener('pointerleave', leave); };
  // hover and focus together
  OI.point = (el, on, off) => { el.addEventListener('pointerenter', (e) => { if (e.pointerType !== 'touch') on(e); }); el.addEventListener('pointerleave', (e) => { if (e.pointerType !== 'touch') off(e); }); el.addEventListener('focusin', on); el.addEventListener('focusout', (e) => { if (!el.contains(e.relatedTarget)) off(e); }); };
  // moving k bays along a corridor: every flat side of it is one projective transform about the vanishing point
  OI.corridor = (vx, vy, axis, D, k) => { // axis: [1,0] right wall, [-1,0] left, [0,1] floor, [0,-1] ceiling
    const a = -k * D * axis[0], b = -k * D * axis[1], c = 1 - a * vx - b * vy;
    return `matrix3d(${1 + a * vx},${a * vy},0,${a},${b * vx},${1 + b * vy},0,${b},0,0,1,0,${-vx * (a * vx + b * vy)},${-vy * (a * vx + b * vy)},0,${c})`;
  };
  const NS = 'xmlns="http://www.w3.org/2000/svg"';
  // the small figure used in every drawing: 40 wide, 122 tall, feet at the bottom
  OI.man = (o = {}) => `<g class="man${o.walk ? ' walk' : ''}" fill="${o.fill || 'currentColor'}"><g class="leg"><path d="M13.4 58H20L19.2 86 18.3 115.6 18.6 118.4 18.4 121.4H11.4C11 119.6 12.6 118 14 116.4L13.6 88z"/></g><g class="leg b"><path d="M20.2 58H26.6L26.6 88 26.2 116.4C27.6 118 29.4 119.6 29 121.4H21.8L21.7 118.4 22 115.6 20.9 86z"/></g><g class="arm"><path d="M11.4 23.6C9 25 8.2 28.4 7.8 33L6.6 46 6.9 59.6 7.4 64 9.4 64.6 10 60 10.2 47 12.2 36z"/></g><g class="arm b"><path d="M28.6 23.6C31 25 31.8 28.4 32.2 33L33.4 46 33.1 59.6 32.6 64 30.6 64.6 30 60 29.8 47 27.8 36z"/></g><path d="M17.6 14.6H22.4V18.8L28.6 21.8C29.6 22.4 29.9 23.4 29.6 25L27.6 40 28.2 63H11.8L12.4 40 10.4 25C10.1 23.4 10.4 22.4 11.4 21.8L17.6 18.8z"/><ellipse class="head" cx="20" cy="8.8" rx="4.9" ry="6.9"/></g>`;
  OI.NS = NS;
  // a hand-drawn ring to fit a box w by h
  OI.ring = (w, h) => 'M' + [[40, 12], [110, -2, 270, 0, 292, 24], [310, 48, 210, 60, 120, 56], [30, 52, 2, 44, 8, 24], [14, 4, 90, 4, 180, 8]].map((a) => a.map((v, i) => (v * (i % 2 ? h / 60 : w / 300)).toFixed(1)).join(' ')).join('C');
  OI.words = (el) => SplitText.create(el, { type: 'words', wordsClass: 'w', aria: 'none' });
  const bright = (el) => { const c = getComputedStyle(el).color.match(/[\d.]+/g).map(Number); return (c[0] + c[1] + c[2]) / 3 > 128; };
  OI.bright = bright;
  const dimOf = (el) => (bright(el) ? '#3a3a3a' : '#c9c9c9');

  // ---------- S1 lit headings ----------
  OI.light = (h, { delay = 0, start = 'top 82%', now = false, duration = 1.1, onComplete } = {}) => {
    if (!OI.moving) return null;
    const dim = dimOf(h), lit = getComputedStyle(h).color; h.dataset.lit = 1;
    let split = SplitText.create(h, { type: 'lines', linesClass: 'lit-line', aria: 'none' });
    split.lines.forEach((l) => { l.style.setProperty('--dim', dim); l.style.setProperty('--lit', lit); });
    const tl = gsap.timeline({ paused: true, onComplete: () => { split.revert(); h.dataset.lit = 2; if (onComplete) onComplete(); } })
      .fromTo(split.lines, { backgroundPosition: '100% 0' }, { backgroundPosition: '0% 0', duration, stagger: .07, ease: LIGHT }, delay);
    if (now) tl.play(); else if (now !== null) ScrollTrigger.create({ trigger: h, start, once: true, onEnter: () => tl.play() });
    return tl;
  };

  // ---------- S2 drawn rules ----------
  OI.rules = (rows) => {
    rows = rows.filter((r) => !r.dataset.ruled); if (!rows.length || !OI.moving) return;
    rows.forEach((r) => {
      r.dataset.ruled = 1; const cs = getComputedStyle(r); if (cs.position === 'static') r.style.position = 'relative';
      r._lines = []; r._words = [...r.children];
      [['Top', 'top:-1px'], ['Bottom', 'bottom:-1px']].forEach(([side, at]) => {
        if (parseFloat(cs['border' + side + 'Width']) < 1) return;
        const l = make(`<i class="rule" aria-hidden="true" style="${at};background:${cs['border' + side + 'Color']}"></i>`); r.style['border' + side + 'Color'] = 'transparent'; r.append(l); r._lines.push(l);
      });
      gsap.set(r._lines, { scaleX: 0 });
      if (r._words.length) gsap.set(r._words, { y: 12, opacity: .3 });
    });
    ScrollTrigger.batch(rows, { start: 'top 90%', once: true, onEnter: (els) => els.forEach((r, i) => {
      gsap.to(r._lines, { scaleX: 1, duration: .7, ease: BUILD, delay: i * .07 });
      if (r._words.length) gsap.to(r._words, { y: 0, opacity: 1, duration: .5, delay: i * .07 + .22, clearProps: 'transform,opacity' });
    }) });
  };

  // ---------- H2, G4: words that fill in ----------
  OI.fill = (el, { figures, dim = dimOf(el) } = {}) => {
    const lit = getComputedStyle(el).color; const sp = OI.words(el); let far = 0; const n = sp.words.length;
    gsap.set(sp.words, { color: dim }); sp.words.forEach((w) => { w.style.transition = 'color .3s'; });
    ScrollTrigger.create({ trigger: el, start: 'top 80%', end: 'top 32%', onUpdate: go, onRefresh: go });
    function go(s) { if (s.progress <= far) return; far = s.progress; const k = Math.ceil(far * n); sp.words.forEach((w, i) => { if (i < k) w.style.color = lit; }); if (figures) figures(k / n, sp.words); }
  };
  OI.read = (el, duration, { late } = {}) => {
    const lit = getComputedStyle(el).color; const sp = OI.words(el); const last = late ? sp.words.filter((w) => late.test(w.textContent)) : []; const rest = sp.words.filter((w) => !last.includes(w));
    gsap.set(sp.words, { color: dimOf(el) });
    OI.once(el, () => { gsap.to(rest, { color: lit, duration: .5, stagger: duration / sp.words.length, ease: 'none' }); if (last.length) gsap.to(last, { color: lit, duration: 1.1, delay: duration, stagger: .2 }); }, 'top 72%');
  };

  // ---------- S6 the logo ----------
  // Rest state is the original drawing. While turning, the ring is worked out from its real tilt, so it passes behind the pillar at the top.
  const CS = Math.cos(.3455), SN = Math.sin(.3455), CE = Math.cos(.829), SE = Math.sin(.829);
  let uid = 0;
  OI.logo = (svg) => {
    const orig = $('path', svg); if (!orig || svg._logo) return svg._logo;
    const id = 'lg' + (++uid);
    const g = make(`<svg ${NS}><g visibility="hidden" fill="currentColor"><mask id="${id}" maskUnits="userSpaceOnUse" x="0" y="-16" width="120" height="152"><rect x="0" y="-16" width="120" height="152" fill="#fff"/><path class="cut" stroke="#000" stroke-width="9.7" fill="#000"/></mask><clipPath id="${id}c"><path d="M-5-20H45.6V140H-5zM74.4-20H125V140H74.4z"/></clipPath><g mask="url(#${id})"><path class="pil" d="M44.46-14H75.54V-9.8H70.55V129.8H75.54V134H44.46V129.8H50.55V-9.8H44.46zM53.15-9.8V129.8H58.3V-9.8zM61.7-9.8V129.8H65.75V-9.8z" fill-rule="evenodd"/></g><g clip-path="url(#${id}c)"><path class="back"/></g><path class="front"/></g></svg>`).firstElementChild;
    svg.append(g); orig.setAttribute('fill', getComputedStyle(orig).fill); g.setAttribute('fill', getComputedStyle(orig).fill);
    const back = $('.back', g), front = $('.front', g), cut = $('.cut', g), pil = $('.pil', g);
    const half = (cx, cy, a, b, t, from) => { const p = []; const c = Math.cos(t), s = Math.sin(t); for (let i = 0; i <= 36; i++) { const u = from + Math.PI * i / 36; const x = a * Math.cos(u), y = b * Math.sin(u); p.push((cx + x * c - y * s).toFixed(2) + ' ' + (cy + x * s + y * c).toFixed(2)); } return p; };
    const api = { a: 0, up: 1, ring: 1 };
    api.draw = () => {
      const ph = api.a * Math.PI * 2; const nx = SN * Math.cos(ph), ny = CS * CE - SN * Math.sin(ph) * SE, nz = CS * SE + SN * Math.sin(ph) * CE;
      const t = -Math.atan2(nx, ny), b = 62 * nz;
      const ann = (from) => 'M' + half(60, 60, 62, b, t, from).join('L') + 'L' + half(58.4, 57.1, 53.8, Math.max(4, b - 8.8), t, from).reverse().join('L') + 'Z';
      const f = ann(0); front.setAttribute('d', f); cut.setAttribute('d', f); back.setAttribute('d', ann(Math.PI));
      pil.setAttribute('transform', `translate(0 ${134 * (1 - api.up)}) scale(1 ${api.up})`);
      [front, back, cut].forEach((e) => e.setAttribute('opacity', api.ring));
    };
    api.show = (live) => { const c = getComputedStyle(orig).fill; g.setAttribute('fill', c); g.setAttribute('visibility', live ? 'visible' : 'hidden'); orig.style.visibility = live ? 'hidden' : ''; };
    api.turn = (by = 1, duration = 1.4, ease = BUILD) => { if (!OI.moving || api.busy) return null; api.busy = true; api.a = by < 1 ? 1 - by : 0; api.show(true); api.draw(); return gsap.to(api, { a: 1, duration, ease, onUpdate: api.draw, onComplete: () => { api.a = 0; api.busy = false; api.show(false); } }); };
    api.spin = () => { api.busy = true; api.show(true); return gsap.to(api, { a: '+=1', duration: 1.6, ease: 'none', repeat: -1, onUpdate: api.draw }); };
    api.arrive = () => { api.busy = true; api.up = .02; api.ring = 0; api.a = .45; api.show(true); api.draw(); return gsap.timeline({ onUpdate: api.draw, onComplete: () => { api.a = 0; api.busy = false; api.show(false); } }).to(api, { up: 1, duration: .5, ease: BUILD }).to(api, { ring: 1, duration: .15 }, .42).to(api, { a: 1, duration: .9 }, .42); };
    svg._logo = api; return api;
  };

  // ---------- S5 the header ----------
  const header = $('header', top);
  if (header && ok) {
    const spacer = make('<div aria-hidden="true"></div>'); spacer.style.height = header.offsetHeight + 'px'; if (getComputedStyle(header.parentElement).position === 'absolute' || getComputedStyle(header).position === 'relative') spacer.style.flex = 'none';
    const wrap = make('<div class="head"><div class="plate"></div></div>'); header.replaceWith(spacer); wrap.append(header); top.prepend(wrap); wrap.addEventListener('focusin', () => wrap.classList.remove('away'));
    const plate = wrap.firstElementChild; const ghost = header.cloneNode(true); ghost.className = 'copy'; ghost.setAttribute('aria-hidden', 'true'); ghost.inert = true; wrap.append(ghost);
    const home = getComputedStyle(header).color; const other = bright(header) ? '#000' : '#fff'; ghost.style.color = other;
    const secs = $$('section, footer, #top > div:not(.head)', top).filter((s) => s.offsetHeight > 40 && !s.closest('.head') && !s.closest('.sheet') && !s.parentElement.closest('section, footer'));
    const colour = (s) => { let e = s; while (e) { const c = getComputedStyle(e).backgroundColor; if (c && !/, 0\)$/.test(c) && c !== 'transparent') return c; e = e.parentElement; } return 'rgb(0, 0, 0)'; };
    const tones = secs.map((s) => { const bg = colour(s); return { s, bg, white: bg.match(/[\d.]+/g).slice(0, 3).reduce((a, v) => a + +v, 0) > 384 }; });
    const homeWhite = !bright(header); let last = scrollY, H = 0, was = '';
    const at = (y) => { for (const t of tones) { const r = t.s.getBoundingClientRect(); if (r.top <= y && r.bottom > y) return [t, r.bottom]; } return [tones[0], 1e6]; };
    const see = () => {
      const y = Math.max(0, scrollY); H = wrap.offsetHeight; const down = y > last + 2, up = y < last - 2;
      if (OI.moving) { if (down && y > 120) wrap.classList.add('away'); else if (up || y < 60) wrap.classList.remove('away'); }
      if (down || up) last = y; wrap.classList.toggle('stuck', y > 24);
      const [a, edge] = at(1), [b] = at(H - 1); const e = a === b ? H : clamp(edge, 0, H); const key = a.bg + b.bg + Math.round(e); if (key === was) return; was = key;
      plate.style.background = `linear-gradient(${a.bg} ${e}px,${b.bg} ${e}px)`;
      const band = (white) => { const A = a.white === white, B = b.white === white; return A && B ? 'none' : A ? `inset(0 0 ${H - e}px 0)` : B ? `inset(${e}px 0 0 0)` : 'inset(0 0 100% 0)'; };
      header.style.clipPath = band(homeWhite); ghost.style.clipPath = band(!homeWhite);
    };
    header.style.color = home; addEventListener('scroll', see, { passive: true }); addEventListener('resize', () => { was = ''; see(); }); setInterval(see, 500); see(); OI.head = wrap;
    // clicks must still reach a part of the header that is showing its other colour
    wrap.addEventListener('click', (e) => { if (header.contains(e.target)) return; header.style.clipPath = 'none'; const t = document.elementFromPoint(e.clientX, e.clientY); was = ''; see(); const go = t && t.closest('a,button'); if (go && header.contains(go)) go.click(); });
    const mark = $('a svg', header), copy = $('a svg', ghost); [mark, copy].forEach((m) => m && $('path', m).setAttribute('fill', 'currentColor'));
    if (mark && OI.moving) {
      const both = [mark, copy].map(OI.logo); const first = !store('seen'); store('seen', '1');
      if (first && store('turn') === null) both.forEach((l) => l.arrive());
      const link = mark.closest('a'); ['pointerenter', 'focus'].forEach((ev) => link.addEventListener(ev, () => both.forEach((l) => l.turn())));
    }
  }

  // ---------- S4 the page turn ----------
  if (OI.moving) {
    const src = $('header a svg', top); const panel = make('<div class="turnpanel" aria-hidden="true"><i></i><span></span></div>'); document.body.append(panel);
    const sheet = $('i', panel), hold = $('span', panel); let ring = null;
    if (src) { const c = src.cloneNode(false); c.setAttribute('width', 82); c.setAttribute('height', 104); c.append($('path', src).cloneNode(true)); $('path', c).style.visibility = ''; hold.append(c); ring = OI.logo(c); }
    const reset = () => { gsap.killTweensOf([sheet, hold, ring]); gsap.set(panel, { visibility: 'hidden' }); gsap.set(hold, { opacity: 0 }); if (ring) { ring.busy = false; ring.show(false); } };
    OI.leave = (href) => {
      store('turn', '1'); gsap.set(panel, { visibility: 'visible' });
      gsap.fromTo(sheet, { xPercent: -110, x: 0 }, { xPercent: 0, duration: .35, ease: BUILD, onComplete: () => { location.href = href; } });
      gsap.to(hold, { opacity: 1, duration: .15, delay: .18 });
      // a quarter turn; if the next page is slow the ring simply keeps going
      if (ring) { ring.busy = false; gsap.delayedCall(.1, () => ring.spin()); }
    };
    if (store('turn')) {
      store('turn', null); gsap.set(panel, { visibility: 'visible' }); gsap.set(sheet, { xPercent: 0 }); gsap.set(hold, { opacity: 1 }); if (ring) ring.turn(.25, .4);
      gsap.to(hold, { opacity: 0, duration: .15, delay: .12 }); gsap.to(sheet, { xPercent: 112, duration: .45, delay: .05, ease: BUILD, onComplete: reset });
      OI.turned = true;
    }
    addEventListener('pageshow', (e) => { if (e.persisted) { store('turn', null); reset(); } });
    document.addEventListener('click', (e) => {
      const a = e.target.closest && e.target.closest('a[href]'); if (!a || e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || a.target) return;
      const u = new URL(a.href, location.href); if (u.origin !== location.origin || !/^(https?|file):$/.test(u.protocol) || !/(\.html|\/)$/.test(u.pathname)) return; if (u.pathname === location.pathname && u.hash) return;
      e.preventDefault(); OI.leave(u.href);
    });
  } else store('turn', null);

  // ---------- smooth scrolling ----------
  if (OI.moving && window.Lenis) {
    const lenis = OI.lenis = new Lenis({ lerp: .13, anchors: true });
    lenis.on('scroll', ScrollTrigger.update); gsap.ticker.add((t) => lenis.raf(t * 1000)); gsap.ticker.lagSmoothing(0);
    const sheet = $('.sheet', top); if (sheet) { sheet.setAttribute('data-lenis-prevent', ''); new MutationObserver(() => (sheet.parentElement.hidden ? lenis.start() : lenis.stop())).observe(sheet.parentElement, { attributes: true, attributeFilter: ['hidden'] }); }
  }

  // ---------- S8 the footer ----------
  const foot = $('footer', top);
  if (foot && OI.moving && !top.hasAttribute('data-still')) {
    const name = $('a', foot); const sp = SplitText.create(name, { type: 'words,chars', aria: 'none' }); gsap.set(sp.chars, { opacity: .22 });
    OI.once(name, () => gsap.to(sp.chars, { opacity: 1, duration: .25, ease: 'none', stagger: { amount: 1.2, from: 'random' } }), 'top 92%');
    const small = $('svg', foot); if (small) { const l = OI.logo(small); OI.once(small, () => l.turn(.25, 1.1, LIGHT), 'top 98%'); }
  }

  // Page scenes run first, then whatever they have not claimed gets the shared entrances.
  OI.scene = (fn) => { try { fn(OI); } catch (e) { console.error(e); } };
  OI.finish = () => {
    if (OI.moving && !top.hasAttribute('data-still')) {
      $$('h1, h2', top).forEach((h, i) => { if (h.dataset.lit || h.closest('.flow, .sheet, .sr')) return; const hero = h.tagName === 'H1'; OI.light(h, hero ? { now: true, delay: OI.turned ? .15 : .4 } : {}); });
      OI.rules($$('[style*="border-top: 1px solid"]', top).filter((r) => !r.closest('.flow, .sheet, footer, .head, .demo, [data-own]')));
    }
    root.classList.add('ready'); clearTimeout(window.__safe); if (ok) { ScrollTrigger.sort(); document.fonts && document.fonts.ready.then(() => ScrollTrigger.refresh()); addEventListener('load', () => ScrollTrigger.refresh()); }
  };
})();

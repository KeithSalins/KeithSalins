// Company
OI.scene(({ $, $$, make, clamp, mix, lay, whole, pic, stage, phone, touch, moving, calm, ok }) => {
  const m = (k) => $(`[data-m="${k}"]`);

  // ---------- O3 portraits. Put an <img> inside a data-picture-slot and it is used in place of the drawing ----------
  const bust = (i, id) => { const s = [['M150 96C150 58 172 40 200 40S250 58 250 96C250 134 230 166 200 166S150 134 150 96z', 64], ['M148 100C148 56 170 36 200 36S252 56 252 100C252 138 230 170 200 170S148 138 148 100z', 78], ['M152 98C152 60 174 42 200 42S248 60 248 98C248 132 228 162 200 162S152 132 152 98z', 58]][i % 3]; return `<svg ${OI.NS} viewBox="0 0 400 500" preserveAspectRatio="xMidYMax slice" aria-hidden="true"><defs><linearGradient id="bl${id}" x1="0" x2="1"><stop offset="0" stop-color="#f1f1f1"/><stop offset=".42" stop-color="#8f8f8f"/><stop offset=".72" stop-color="#1f1f1f"/></linearGradient></defs><g transform="translate(0 92)" fill="url(#bl${id})"><path d="M176 150H224V214H176z"/><path d="M${s[1] - 8} 420C${s[1] - 6} 300 ${s[1] + 22} 250 176 206Q200 226 224 206C${378 - s[1]} 250 ${406 - s[1]} 300 ${408 - s[1]} 420z"/><path d="${s[0]}"/></g></svg>`; };
  (() => {
    const sec = m('O3'), slots = $$('[data-picture-slot]', sec); const cards = slots.map((s) => s.parentElement);
    slots.forEach((s, i) => { const im = $('img', s); s.classList.add('port'); s.style.cssText = 'width:100%;aspect-ratio:4/5'; if (im) { const c = im.cloneNode(); c.alt = ''; const d = make('<div class="dark"></div>'), l = make('<div class="lamp"></div>'); d.append(c); l.append(im); s.replaceChildren(d, l); } else s.replaceChildren(make(`<div class="dark">${bust(i, 'd' + i)}</div>`), make(`<div class="lamp">${bust(i, 'l' + i)}</div>`), make('<span class="soon">Portrait</span>')); });
    if (!moving) return; sec.classList.add('ports');
    const lit = (s, k, duration) => gsap.to(s, { '--k': k, duration, ease: 'light', overwrite: 'auto' }); const L = { x: .1 }; const place = () => slots.forEach((s, i) => s.style.setProperty('--lx', ((phone ? .12 : clamp(L.x * 3 - i, .02, .98)) * 100).toFixed(1) + '%')); place();
    const bios = cards.map((c) => { const p = c.lastElementChild; p.classList.add('bio'); return p; });
    cards.forEach((c, i) => {
      const h = $('h3', c); const b = make(`<button type="button" class="who-btn" aria-expanded="false">${h.innerHTML}</button>`); h.replaceChildren(b); const set = (yes) => { cards.forEach((o, j) => { o.classList.toggle('open', yes && j === i); o.classList.toggle('shy', yes && j !== i); $('.who-btn', o).setAttribute('aria-expanded', yes && j === i); }); };
      if (phone) { ScrollTrigger.create({ trigger: slots[i], start: 'top 55%', once: true, onEnter: () => lit(slots[i], 1, 1.6) }); ScrollTrigger.create({ trigger: c, start: 'top 52%', end: 'bottom 40%', onEnter: () => c.classList.add('open') }); b.addEventListener('click', () => c.classList.toggle('open')); return; }
      OI.point(c, () => set(true), () => set(false)); b.addEventListener('click', () => set(true));
    });
    if (!phone) { OI.once(slots[0], () => slots.forEach((s, i) => gsap.to(s, { '--k': 1, duration: 1.7, delay: i * .22 })), 'top 68%'); const grid = cards[0].parentElement; OI.pointer(grid, (u) => gsap.to(L, { x: u, duration: .9, onUpdate: place, overwrite: true })); }
  })();
  if (!moving) return;

  // ---------- O1 the ring turns ----------
  (() => {
    const sec = m('O1'), img = $('img', sec); const st = stage(img, 2200, 1300); const F = 2441.95, C = [1.5743, 1.9498, 10], RO = 1.4852, RI = 1.385, HT = .217, TILT = .6097, AZ = 4.1057; const ph = Math.atan(463 / F), cp = Math.cos(ph), sp = Math.sin(ph); const LN = Math.hypot(.7, .4, .6), L = [-.7 / LN, .4 / LN, -.6 / LN]; const PX = 1.624, PR = .335, G = -.3;
    const X0 = 1000, Y0 = 380, W = 1200, H = 920, S = phone ? .5 : .75; const mk = () => { const c = document.createElement('canvas'); c.width = W * S; c.height = H * S; c.style.cssText = `left:${X0}px;top:${Y0}px;width:${W}px;height:${H}px`; const g = c.getContext('2d'); return [c, g]; };
    const [cb, gb] = mk(), [cf, gf] = mk(), [cs, gs] = mk();
    const P = (p) => { const y = p[1] * cp - p[2] * sp, z = p[1] * sp + p[2] * cp; return [(1100 + F * p[0] / z - X0) * S, (650 - F * y / z - Y0) * S]; };
    const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; const N = phone ? 120 : 200; const o = { az: AZ - 2.3, r: 0, push: 0, dim: 0 }; const sm = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
    const quad = (g, a, b, c, d, v) => { const q = Math.round(255 * v); g.fillStyle = g.strokeStyle = `rgb(${q},${q},${q})`; g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.lineTo(c[0], c[1]); g.lineTo(d[0], d[1]); g.closePath(); g.fill(); g.stroke(); };
    const draw = () => {
      const az = o.az + o.push; const ct = Math.cos(TILT), s = Math.sin(TILT), ca = Math.cos(az), sa = Math.sin(az); const ax = [s * ca, ct, s * sa], u = [ct * ca, -s, ct * sa], v = [ax[1] * u[2] - ax[2] * u[1], ax[2] * u[0] - ax[0] * u[2], ax[0] * u[1] - ax[1] * u[0]];
      [gb, gf, gs].forEach((g) => { g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, W * S, H * S); g.lineWidth = .7; }); if (o.r <= 0) return;
      const ring = []; const back = Math.atan2(v[2], u[2]); // the direction that points away from us
      for (let i = 0; i <= N; i++) { const t = back + Math.PI + 2 * Math.PI * i / N; const n = [0, 1, 2].map((k) => Math.cos(t) * u[k] + Math.sin(t) * v[k]); const at = (r, h) => [0, 1, 2].map((k) => C[k] + n[k] * r + ax[k] * h); const w = [at(RO, HT / 2), at(RI, HT / 2), at(RO, -HT / 2), at(RI, -HT / 2)]; ring.push({ n, w, p: w.map(P) }); }
      const eye = (q, n) => dot([-q[0], -q[1], -q[2]], n) > 0; const day = (n) => .27 + .66 * sm(-.2, .3, dot(n, L)); const topV = day(ax), lowV = .16; const order = [];
      for (let i = 0; i < N; i++) { const a = ring[i], b = ring[i + 1]; const far = 1 - Math.abs(2 * (i + .5) / N - 1); if (1 - far > o.r) continue; if (1 - far > 1) continue; const n = [0, 1, 2].map((k) => (a.n[k] + b.n[k]) / 2); order.push({ a, b, n, z: n[2] * RO }); }
      order.sort((p, q) => q.z - p.z);
      // the inside of the ring is shaded by the ring itself and by the pillar
      const inner = (p, n) => { const m3 = [-n[0], -n[1], -n[2]]; let k = day(m3); const d = L[0] * L[0] + L[2] * L[2], ex = p[0] - PX, ez = p[2] - 10; const b = ex * L[0] + ez * L[2], c = ex * ex + ez * ez - PR * PR; const disc = b * b - d * c; if (disc > 0 && -b + Math.sqrt(disc) > 0) k = Math.min(k, .24); const q = [p[0] - C[0], p[1] - C[1], p[2] - C[2]], la = dot(L, ax); if (la > 0) { const t = (HT / 2 - dot(q, ax)) / la; const e = [0, 1, 2].map((j) => q[j] + L[j] * t - ax[j] * HT / 2); if (Math.hypot(...e) > RI) k = Math.min(k, .27); } return k; };
      for (const { a, b, n, z } of order) {
        const g = z > 0 ? gb : gf; const [A0, A1, A2, A3] = a.p, [B0, B1, B2, B3] = b.p; const mo = a.w[0], mi = a.w[1]; const f = o.dim; const grain = 1 + Math.sin(n[0] * 41 + n[2] * 29) * .012;
        if (eye(a.w[3], [-n[0], -n[1], -n[2]])) quad(g, A1, B1, B3, A3, f * inner([(mi[0] + a.w[3][0]) / 2, (mi[1] + a.w[3][1]) / 2, (mi[2] + a.w[3][2]) / 2], n) * grain);
        if (eye(mo, n)) quad(g, A0, B0, B2, A2, f * day(n) * grain);
        if (eye(mo, ax)) quad(g, A0, B0, B1, A1, f * topV); else if (eye(a.w[2], [-ax[0], -ax[1], -ax[2]])) quad(g, A2, B2, B3, A3, f * lowV);
      }
      // the ring's shadow on the pillar, column by column
      const hit = (q) => { const la = dot(L, ax); const e = [q[0] - C[0], q[1] - C[1], q[2] - C[2]]; const s0 = dot(e, ax); let yes = false; for (const h of [-HT / 2, 0, HT / 2]) { const t = (h - s0) / la; if (t <= 0) continue; const r = Math.hypot(...[0, 1, 2].map((k) => e[k] + L[k] * t - ax[k] * h)); if (r > RI && r < RO) { yes = true; break; } } return yes; };
      gf.save(); gf.globalCompositeOperation = 'destination-over'; const cols = 22; gs.fillStyle = gs.strokeStyle = '#000'; const strip = []; for (let i = 0; i <= cols; i++) { const t = Math.PI + Math.PI * i / cols; const n = [Math.cos(t), 0, Math.sin(t)]; const x = PX + n[0] * PR, z = 10 + n[2] * PR; let y0 = null, y1 = null; if (dot(n, L) > .02) for (let y = .12; y < 2.9; y += .02) if (hit([x, y, z])) { if (y0 === null) y0 = y; y1 = y; } strip.push(y0 === null ? null : [P([x, y0, z]), P([x, y1 + .02, z])]); }
      for (let i = 0; i < cols; i++) if (strip[i] && strip[i + 1]) { const [a, b] = [strip[i], strip[i + 1]]; gs.beginPath(); gs.moveTo(...a[0]); gs.lineTo(...b[0]); gs.lineTo(...b[1]); gs.lineTo(...a[1]); gs.closePath(); gs.fill(); gs.stroke(); }
      gf.globalAlpha = .7 * o.r * o.dim; gf.drawImage(cs, 0, 0); gf.restore();
      // and on the square: it falls away from the sun, over the people
      gs.clearRect(0, 0, W * S, H * S); const fall = (q) => { const t = (q[1] - G) / L[1]; return [q[0] - L[0] * t, G, q[2] - L[2] * t]; }; gs.beginPath(); for (const { a, b } of order) { const s0 = a.w.map((q) => P(fall(q))), s1 = b.w.map((q) => P(fall(q))); [[0, 1], [0, 2], [1, 3], [2, 3]].forEach(([i, j]) => { gs.moveTo(...s0[i]); gs.lineTo(...s1[i]); gs.lineTo(...s1[j]); gs.lineTo(...s0[j]); gs.closePath(); gs.fill(); gs.beginPath(); }); }
      gb.save(); gb.globalCompositeOperation = 'destination-over'; gb.globalAlpha = .86 * o.dim; gb.drawImage(cs, 0, 0); gb.restore();
    };
    const base = whole(st, 'monument-pillar'), shaft = pic('monument-shaft', [1360, 110, 296, 996]); const p = m('O1p'); p.innerHTML = p.textContent.replace(/^(.*?\.) (.*)$/, '<span>$1</span> <span>$2</span>'); const [one, two] = p.children; gsap.set([one, two], { color: '#5c5c5c' }); gsap.to(one, { color: '#fff', duration: .8, delay: .5 }); const said = gsap.to(two, { color: '#fff', duration: 1.2, delay: 3 });
    OI.ready([base, shaft]).then(() => {
      lay(st, [base, cb, shaft, cf]); draw(); let slow = null;
      gsap.timeline({ onUpdate: draw }).to(o, { dim: 1, duration: 1.2, ease: 'power1.out' }, .9).to(o, { r: 1, duration: 2.6, ease: 'build' }, .9).to(o, { az: AZ, duration: 4.4, ease: 'power2.out' }, .9).call(() => { ready = true; if (go) play(); });
      let ready = false, go = false; const speed = { v: 0 }; const step = (t, dt) => { o.az += speed.v * Math.min(dt, 60) / 1000; if (!heavy) draw(); }; let heavy = false; const play = () => { gsap.ticker.add(step); gsap.to(speed, { v: .05, duration: 5, ease: 'power1.in' }); };
      if (phone) return; OI.living(st.box, () => { go = true; if (ready) play(); }, () => { go = false; gsap.ticker.remove(step); }, { host: sec });
      const push = gsap.quickTo(o, 'push', { duration: 2.6, ease: 'power2.out', onUpdate: draw }); OI.pointer(sec, (u) => ready && push((u - .5) * .3), () => push(0));
    });
  })();

  OI.fill(m('O2'));

  // ---------- O4 three things we hold to ----------
  (() => {
    const sec = m('O4'), list = sec.firstElementChild.lastElementChild, B = [...list.children]; list.classList.add('stack');
    B.forEach((b, i) => { b.dataset.ruled = 1; b.classList.add('stone'); const h = $('h3', b); const t = make(`<button type="button" aria-expanded="false">${h.innerHTML}</button>`); h.replaceChildren(t); const set = (y) => { b.classList.toggle('fwd', y); t.setAttribute('aria-expanded', y); };
      if (phone) { t.addEventListener('click', () => set(!b.classList.contains('fwd'))); return; } OI.point(b, () => set(true), () => set(false)); t.addEventListener('click', () => set(true)); });
    const up = [...B].reverse(); gsap.set(up, { x: (i) => (i % 2 ? -1 : 1) * 90, y: -34, opacity: .12 }); OI.once(list, () => { const t = gsap.timeline(); up.forEach((b, i) => t.to(b, { x: 0, opacity: 1, duration: .75, ease: 'build' }, i * .5).to(b, { y: 0, duration: .3, ease: 'power2.in' }, i * .5 + .6)); t.set(B, { clearProps: 'transform,opacity' }); }, 'top 66%');
  })();

  // ---------- O5 engineers and accountants walk towards each other ----------
  (() => {
    const h = $('h2', m('O5')); h.dataset.lit = 1; h.innerHTML = h.textContent.replace(/engineers|accountants/g, '<b>$&</b>').replace(/ and /, ' <i>and</i> ').replace(/(who like.*)$/, '<i>$1</i>'); const [a, b] = $$('b', h), dim = $$('i', h); let fa = 0, fb = 0;
    const fit = () => { gsap.set([a, b], { x: 0 }); fa = innerWidth - a.getBoundingClientRect().right - 24; fb = -(b.getBoundingClientRect().left - 24); }; fit(); const go = (p) => { const k = 1 - gsap.parseEase('power1.out')(clamp(p)); gsap.set(a, { x: fa * k }); gsap.set(b, { x: fb * k }); gsap.set(dim, { opacity: .16 + .84 * clamp((p - .72) / .28) }); };
    ScrollTrigger.create({ trigger: h, start: 'top 98%', end: 'top 45%', onRefreshInit: fit, onUpdate: (s) => go(s.progress), onRefresh: (s) => go(s.progress) });
  })();
});
OI.finish();

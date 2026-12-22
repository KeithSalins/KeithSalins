// Godfrey
OI.scene(({ $, $$, make, clamp, mix, stage, phone, touch, moving, calm, ok }) => {
  const m = (k) => $(`[data-m="${k}"]`); if (!moving) return;

  // ---------- G1 morning in the room ----------
  (() => {
    const t = OI.table(m('G1')); t.reach = .1; const st = t.st;
    t.go.then(() => { t.to(1, 5, 'sine.inOut'); });
    // dust, only where the light falls
    const cv = document.createElement('canvas'); const c = cv.getContext('2d'); cv.className = 'dust'; st.box.append(cv); const N = phone ? 26 : 60; const P = Array.from({ length: N }, () => ({ x: Math.random(), y: Math.random(), r: .5 + Math.random() * 1.3, v: .004 + Math.random() * .008, p: Math.random() * 6.3 }));
    const fit = () => { cv.width = st.box.offsetWidth; cv.height = st.box.offsetHeight; }; new ResizeObserver(fit).observe(st.box);
    let T = 0; const step = (now, dt) => { T += Math.min(dt, 60) / 1000; const w = cv.width, h = cv.height; c.clearRect(0, 0, w, h); c.fillStyle = '#fff'; for (const p of P) { const y = (p.y - T * p.v + 40) % 1, x = p.x + Math.sin(T * .22 + p.p) * .018; const nx = (x * w - st.x) / st.s, ny = (y * h - st.y) / st.s; const beam = Math.max(0, Math.sin((nx + ny * .53) / 92)); c.globalAlpha = beam * .6 * (.5 + .5 * Math.sin(T * .8 + p.p)) * Math.sin(Math.PI * y) * clamp(t.reach * 1.4); c.beginPath(); c.arc(x * w, y * h, p.r, 0, 7); c.fill(); } };
    OI.living(st.box, () => gsap.ticker.add(step), () => gsap.ticker.remove(step));
  })();

  // ---------- G2 one sheet of paper goes through the firm ----------
  (() => {
    const sec = m('G2'), grid = $('.stages', sec), col = [...grid.children]; const W = phone ? 380 : 1320, H = phone ? 210 : 330, k = phone ? .62 : 1; let X = phone ? [66, 190, 314] : [150, 610, 1070]; const Y = phone ? 128 : 196;
    const svg = make(`<svg class="papers" ${OI.NS} viewBox="0 0 ${W} ${H}" fill="none" stroke="#000" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><g class="pile"></g><g class="sheetp"><rect x="-68" y="-90" width="136" height="180" fill="#fff"/><path class="wr" stroke-width="2"/><g class="sg"><path class="ink" d="M-42 66C-34 46-25 44-26 53S-36 72-29 69-11 50-6 53-14 71-8 69 6 56 11 58 8 69 13 68 28 58 44 56" stroke-width="2.2"/></g></g><g class="gate"><path class="bar" fill="#000" stroke="none" d="M-104-112H104V-98H-104z"/><path class="ray" stroke="none" fill="#000" opacity=".07" d="M-92-98H92L84-60H-84z"/></g><g class="pen"><path d="M0 0L5-15 37-73 46-68 14-10z" fill="#fff"/><path d="M0 0L5-15 14-10z" fill="#000"/></g></svg>`);
    const wrap = make('<div class="paper-run"></div>'); wrap.append(svg); grid.before(wrap); col.forEach((d) => $('p', d).classList.add('sr'));
    const sh = $('.sheetp', svg), wr = $('.wr', svg), ink = $('.ink', svg), pen = $('.pen', svg), gate = $('.gate', svg), pile = $('.pile', svg);
    const seed = Array.from({ length: 6 }, (_, r) => Array.from({ length: 9 }, (_, i) => [Math.sin(r * 7.3 + i * 4.1) * 7, Math.sin(r * 3.7 + i * 9.7) * 13]));
    const o = { n: 0, x: 0, y: 0, r: 0, ink: 0, pen: 0 };
    const draw = () => {
      let d = ''; for (let r = 0; r < 6; r++) { const pts = seed[r].map(([a, b], i) => [-46 + i * 11.5 + a * (1 - o.n), -62 + r * 19 + b * (1 - o.n)]); d += 'M' + pts[0].map((v) => v.toFixed(1)); for (let i = 1; i < 9; i++) { const q = pts[i - 1], e = pts[i]; d += `Q${q[0].toFixed(1)} ${q[1].toFixed(1)} ${((q[0] + e[0]) / 2).toFixed(1)} ${((q[1] + e[1]) / 2).toFixed(1)}`; } }
      wr.setAttribute('d', d); sh.setAttribute('transform', `translate(${o.x} ${o.y}) rotate(${o.r}) scale(${k})`); const len = ink.getTotalLength(); ink.style.strokeDasharray = len; ink.style.strokeDashoffset = len * (1 - o.ink); ink.style.opacity = o.ink > 0 ? 1 : 0;
      const p = ink.getPointAtLength(len * o.ink); pen.style.opacity = o.pen; pen.setAttribute('transform', `translate(${o.x + p.x * k + (1 - o.pen) * 60} ${o.y + p.y * k - (1 - o.pen) * 60}) scale(${k})`);
    };
    gate.setAttribute('transform', `translate(${X[1]} ${Y}) scale(${k})`); const bx = X[2] + (phone ? 6 : 34), by = Y + 8; let n = 0; const add = () => { const g = make(`<svg ${OI.NS}><rect x="${-68 * k}" y="${-90 * k}" width="${136 * k}" height="${180 * k}" fill="#fff" transform="translate(${bx + (n % 3) * 3 - 3} ${by - n * 3}) rotate(${[3, -2, 1.4, -3, 2][n % 5]})"/></svg>`).firstElementChild; pile.append(g); n++; };
    const at = (i) => col.forEach((d, j) => d.classList.toggle('now', j === i)); add(); add();
    const tl = gsap.timeline({ paused: true, repeat: -1, onUpdate: draw, onRepeat: () => { add(); if (n > 9) { const old = [...pile.children]; gsap.to(old, { x: 260, opacity: 0, duration: .5, ease: 'build', onComplete: () => old.forEach((e) => e.remove()) }); n = 0; add(); } } });
    tl.set(o, { n: 0, x: X[0], y: -130, r: -24, ink: 0, pen: 0 }).call(at, [0]).to(o, { y: Y, duration: 1, ease: 'light' }, 0).to(o, { r: -5, duration: 1.1, ease: 'light' }, 0).addLabel('s0', 1.05)
      .to(o, { x: X[1], r: 0, duration: .75, ease: 'build' }, 1.25).call(at, [1], 1.6).to(o, { n: 1, duration: .75, ease: 'build' }, 1.85).addLabel('s1', 2.6)
      .to(o, { x: X[2] - (phone ? 6 : 40), duration: .75, ease: 'build' }, 2.75).call(at, [2], 3.1).to(o, { pen: 1, duration: .25 }, 3.4).to(o, { ink: 1, duration: .6, ease: 'none' }, 3.65).addLabel('s2', 4.25).to(o, { pen: 0, duration: .25 }, 4.3).to(o, { x: bx, y: () => by - n * 3, r: -2, duration: .45, ease: 'build' }, 4.45).to({}, { duration: .1 });
    draw(); let held = -1, run = false; const live = OI.living(wrap, () => { run = true; if (held < 0) tl.play(); }, () => { run = false; tl.pause(); });
    col.forEach((d, i) => { const h = $('h3', d); const b = make(`<button type="button" class="stagebtn">${h.innerHTML}</button>`); h.replaceChildren(b); const stop = () => { held = i; tl.pause(); const t = tl.labels['s' + i]; gsap.killTweensOf(tl); if (tl.time() > t + .02) tl.time(Math.max(0, t - .7), true); tl.tweenTo(t, { duration: .7, ease: 'build', overwrite: true }); at(i); }; const go = () => { held = -1; gsap.killTweensOf(tl); if (run) tl.play(); }; OI.point(d, stop, go); b.addEventListener('click', stop); });
  })();

  // ---------- G3 services in motion ----------
  (() => {
    const sec = m('G3'), rows = $$('[data-svc]', sec); const D = rows.map((r) => [$('h3', r).textContent, $('p', r).textContent]);
    if (phone) { rows.forEach((r) => { r.classList.add('svc'); ScrollTrigger.create({ trigger: r, start: 'top 62%', end: 'bottom 62%', onToggle: (s) => r.classList.toggle('on', s.isActive) }); }); return; }
    const list = make('<div class="svc-list sr"></div>'); rows[0].before(list); list.append(...rows); rows.forEach((r) => { r.dataset.ruled = 1; });
    const G = [[0, 1, 2], [3, 4], [5, 6]]; const ui = make(`<div class="drift" aria-hidden="true">${G.map((g) => `<div class="lane"><div class="belt">${[0, 1, 2].map(() => `<div class="set">${g.map((i) => `<span class="nm" data-i="${i}">${D[i][0]}</span>`).join('')}</div>`).join('')}</div></div>`).join('')}</div>`); const say = make('<p class="svc-say" aria-hidden="true"></p>'); list.before(ui, say);
    const names = $$('.nm', ui), belts = $$('.belt', ui); const tw = belts.map((b, i) => { const w = () => b.firstElementChild.offsetWidth; return gsap.fromTo(b, { x: () => (i % 2 ? -w() : 0) }, { x: () => (i % 2 ? 0 : -w()), duration: 52 + i * 9, ease: 'none', repeat: -1, paused: true }); });
    let over = null, call = null, live = false; const speed = (v) => tw.forEach((t) => gsap.to(t, { timeScale: v, duration: .5, overwrite: true }));
    const pick = () => { if (over === null) { const w = innerWidth; const vis = names.filter((e) => { const r = e.getBoundingClientRect(); return r.left > -40 && r.right < w + 40; }); names.forEach((e) => e.classList.remove('lit')); gsap.utils.shuffle(vis).slice(0, 2 + (Math.random() > .5)).forEach((e) => e.classList.add('lit')); } call = gsap.delayedCall(2.6, pick); };
    const on = (e) => { over = e; speed(0); names.forEach((q) => q.classList.toggle('lit', q === e)); say.textContent = D[e.dataset.i][1]; say.classList.add('on'); }; const off = () => { over = null; if (live) speed(1); say.classList.remove('on'); };
    names.forEach((e) => { e.addEventListener('pointerenter', () => on(e)); e.addEventListener('pointerleave', off); });
    const l = OI.living(ui, () => { live = true; tw.forEach((t) => t.play()); speed(1); pick(); }, () => { live = false; tw.forEach((t) => t.pause()); call && call.kill(); }, { host: sec }); sec.style.position = 'relative';
    const b = make('<button type="button" class="pause aslist" aria-expanded="false">Show as a list</button>'); l.button.after(b); b.addEventListener('click', () => { const show = list.classList.contains('sr'); list.classList.toggle('sr', !show); ui.hidden = say.hidden = l.button.hidden = show; b.textContent = show ? 'Show it moving' : 'Show as a list'; b.setAttribute('aria-expanded', show); ScrollTrigger.refresh(); });
  })();

  OI.read($('blockquote', m('G4')), 2.6, { late: /^(more|stress-free|stress-|free)$/ });

  // ---------- G5 yours ----------
  (() => { const h = $('h2', m('G5')); h.dataset.lit = 1; h.innerHTML = h.textContent.replace('Yours', '<span class="yrs">Yours</span>'); const y = $('.yrs', h); const rest = document.createElement('span'); while (y.nextSibling) rest.append(y.nextSibling); h.append(rest); gsap.set(rest, { color: '#3a3a3a' }); OI.once(h, () => { gsap.to(rest, { color: '#fff', duration: .8 }); gsap.fromTo(y, { backgroundPosition: '100% 0' }, { backgroundPosition: '0% 0', duration: 1.8, delay: .9, ease: 'build', onComplete: () => y.classList.add('full') }); }, 'top 74%'); })();
});
OI.finish();

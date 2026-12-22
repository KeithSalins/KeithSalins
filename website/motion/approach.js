// Approach
OI.scene(({ $, $$, make, clamp, mix, pic, lay, whole, stage, phone, touch, moving, calm, ok }) => {
  const m = (k) => $(`[data-m="${k}"]`);

  // ---------- A2 five steps, one drawing. With reduced motion the drawing simply changes ----------
  (() => {
    const sec = m('A2'), ol = $('.steps5', sec), items = $$('.step', ol); if (!ok) return;
    const man = (x, y, h, extra = '') => `<g transform="translate(${x} ${y - h}) scale(${h / 122})" ${extra}>${OI.man({ fill: '#000' })}</g>`;
    const chair = (x, f) => `<path d="M${x} 440v-34h${26 * f}v34M${x} 406v-42"/>`;
    const mk = () => {
      const floors = []; for (let i = -6; i <= 4; i++) if (i) { const y = 100 + i * 352; floors.push(`<path d="M60 ${y}H600V${y + 340}H60z" fill="#0b0b0b"/>${Array.from({ length: 9 }, (_, j) => `<path d="M${60 + j * 60 + 26} ${y + 24}V${y + 316}" stroke="#4a4a4a" stroke-width="4"/>`).join('')}`); }
      const svg = make(`<svg class="plan" ${OI.NS} viewBox="0 0 660 560" fill="none" stroke="#000" stroke-width="2" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><g class="cam">
<g data-a="5" class="tower" stroke="none">${floors.join('')}<path d="M60 -2012H600v-30H60z" fill="#0b0b0b"/></g><path data-l="5" d="M-900 1860H1600" stroke-width="7"/>
<g data-a="4" class="rooms" stroke="none"><path class="room" d="M61 101H240V241H61z" fill="#c9c9c9"/><path class="room" d="M241 101H420V241H241z" fill="#c9c9c9"/><path class="room" d="M421 101H599V241H421z" fill="#c9c9c9"/></g>
<path data-l="4" d="M60 242V100H600V242M240 100V242M420 100V242M48 100H612"/>
<g data-a="4" class="names" stroke="none" fill="#000" font-size="23" text-anchor="middle"><text x="150" y="178">Bookkeeping</text><text x="330" y="178">Tax</text><text x="510" y="178">Audit prep</text></g>
<path data-l="1" d="M96 440H310" class="g1"/><path data-l="1" d="M150 382H256M162 382V440M244 382V440"/><g data-l1="1"><path data-l="1" d="M118 440v-32h24v32M118 408v-42"/><path data-l="1" d="M288 440v-32h-24v32M288 408v-42"/></g>
<path data-l="2" d="M60 440V242H340V440M60 440H340"/><path data-l="2" d="M50 242H350M50 234H350"/>
<g data-a="2" class="walkers" stroke="none">${man(66, 440, 84)}${man(92, 440, 80)}</g>
<path data-l="3" d="M340 242H600V440H340M600 242H610M600 234H350"/><path data-l="3" d="M340 440V322H340"/><path class="leaf" data-l="3" d="M340 322L340 440L340 440L340 322z" fill="#fff"/><g data-a="3" stroke="none">${man(430, 440, 82)}${man(466, 440, 86)}</g>
</g></svg>`);
      const cam = $('.cam', svg), leaf = $('.leaf', svg), rooms = $$('.room', svg), names = $$('text', svg), walkers = $('.walkers', svg);
      const CAM = [[1.62, 200, 372], [1.62, 200, 372], [1.5, 204, 330], [1.12, 330, 330], [1.02, 330, 268], [.2, 330, 40]]; const view = { s: 1.62, x: 200, y: 372 }; const place = () => cam.setAttribute('transform', `translate(330 280) scale(${view.s}) translate(${-view.x} ${-view.y})`); const swing = { o: 0 }; const hang = () => { const o = swing.o; leaf.setAttribute('d', `M340 322L${340 + 52 * o} ${322 + 13 * o}V${440 + 15 * o}L340 440z`); }; let now = 0;
      const set = (n, d = 1) => {
        const back = n < now; now = n; const [s, x, y] = CAM[n]; gsap.to(view, { s, x, y, duration: 1.3 * d, ease: 'build', onUpdate: place, overwrite: true });
        $$('[data-l]', svg).forEach((e) => { const k = +e.dataset.l; gsap.to(e, { drawSVG: k <= n ? '0% 100%' : '0% 0%', duration: (back ? .4 : .95) * d, delay: (k === n && !back ? .3 : 0) * d, ease: 'build', overwrite: true }); });
        $$('[data-a]', svg).forEach((e) => { const k = +e.dataset.a; gsap.to(e, { opacity: k <= n ? 1 : 0, duration: .6 * d, delay: (k === n && !back ? (n === 5 ? .5 : .85) : 0) * d, overwrite: 'auto' }); });
        gsap.to(walkers, { x: n >= 2 ? 0 : -70, duration: 1.1 * d, delay: (n === 2 ? .8 : 0) * d, overwrite: 'auto' });
        gsap.to(swing, { o: n >= 3 ? 1 : 0, duration: .9 * d, delay: (n === 3 ? 1.1 : 0) * d, ease: 'build', onUpdate: hang, overwrite: true });
        rooms.forEach((r, i) => gsap.to(r, { attr: { fill: n >= 4 ? '#ffffff' : '#c9c9c9' }, duration: .4 * d, delay: (n === 4 ? 1.2 + i * .45 : 0) * d, overwrite: true })); names.forEach((r, i) => gsap.to(r, { opacity: n >= 4 ? 1 : 0, duration: .4 * d, delay: (n === 4 ? 1.3 + i * .45 : 0) * d, overwrite: true }));
      };
      place(); hang(); gsap.set($$('[data-l]', svg), { drawSVG: '0% 0%', attr: { 'stroke-linecap': 'butt' } }); gsap.set($$('[data-a]', svg), { opacity: 0 }); gsap.set(names, { opacity: 0 }); gsap.set(walkers, { x: -70 }); return { svg, set };
    };
    const pace = calm ? 0 : 1; items.forEach((li) => { li.dataset.own = 1; });
    if (phone) { items.forEach((li, i) => { const d = mk(); const w = make('<div class="mini"></div>'); w.append(d.svg); li.prepend(w); d.set(i, 0); if (calm) d.set(i + 1, 0); else ScrollTrigger.create({ trigger: w, start: 'top 74%', once: true, onEnter: () => d.set(i + 1, 1) }); }); ol.classList.add('steps-phone'); return; }
    const d = mk(); const decide = items.map((li) => { const p = li.lastElementChild; const t = p.cloneNode(true); t.firstElementChild.remove(); p.classList.add('sr'); return t.textContent.trim(); });
    const wrap = make('<div class="going"><div class="going-draw"><div class="going-fix"><div class="tag" aria-hidden="true"><div class="tag-in"><p><span>What you decide</span></p><p class="b"></p></div></div></div></div></div>'); ol.before(wrap); wrap.append(ol); const fix = $('.going-fix', wrap), tag = $('.tag', wrap), face = $('.tag .b', wrap); fix.prepend(d.svg); ol.classList.add('steps-run');
    let cur = -1; const flip = (i) => { if (calm) { face.textContent = decide[i]; tag.classList.add('on'); return; } gsap.timeline().call(() => tag.classList.remove('on')).call(() => { face.textContent = decide[i]; }, null, cur < 0 ? 0 : .32).call(() => tag.classList.add('on'), null, 1.15); };
    const go = (i) => { if (i === cur) return; flip(i); cur = i; d.set(i + 1, pace); items.forEach((li, j) => li.classList.toggle('now', j === i)); };
    items.forEach((li, i) => {
      const n = li.firstElementChild; const b = make(`<button type="button" class="num" aria-label="Go to step ${i + 1}">${i + 1}</button>`); n.replaceWith(b);
      b.addEventListener('click', () => { const y = scrollY + li.getBoundingClientRect().top - innerHeight * .3; OI.lenis ? OI.lenis.scrollTo(y) : scrollTo({ top: y }); });
      ScrollTrigger.create({ trigger: li, start: 'top 58%', end: 'bottom 58%', onToggle: (s) => s.isActive && go(i) });
    });
    go(0);
  })();

  if (!moving) return;

  // ---------- A1 the sun goes round ----------
  (() => {
    const img = m('A1'); const st = stage(img, 2200, 1200); const shade = make('<div class="sweep morning"></div>'); st.box.append(shade); delete img.dataset.dim;
    const P = [[953, 985, 73, 126], [1038, 985, 82, 123], [1309, 988, 75, 78], [1557, 982, 47, 69]]; const base = whole(st, 'arcade-empty'), men = P.map((b, i) => pic('arcade-p' + (i + 1), b));
    OI.ready([base, ...men]).then(() => {
      lay(st, [base]); lay(st, men); gsap.set(men, { opacity: .25, clipPath: 'inset(0 45% 0 0)' }); const o = { p: 0, q: 0 };
      const set = () => { shade.style.transform = `translateX(${mix(-6, 96, o.p) - o.q * 46}%) skewX(-28deg)`; };
      set(); gsap.to(o, { p: 1, duration: 2, delay: OI.turned ? .3 : .1, ease: 'power2.inOut', onUpdate: set }); gsap.to(men, { opacity: 1, clipPath: 'inset(0 0% 0 0)', duration: .9, stagger: .12, delay: 1.7 });
      ScrollTrigger.create({ trigger: st.box, start: 'top top', end: 'bottom top', onUpdate: (s) => { o.q = s.progress; set(); } });
    });
  })();

  // ---------- A3 who walks in ----------
  (() => {
    const sec = m('A3'), rows = $$('[data-role]', sec), old = rows[0].parentElement; const data = rows.map((r) => [$('h3', r).textContent, $('p', r).textContent]); rows.forEach((r) => { r.dataset.ruled = 1; });
    const ui = make(`<div class="roles"><div class="role-row">${data.map(([t, p], i) => `<button type="button" class="role" aria-pressed="false" aria-describedby="rs${i}"><span class="beam"></span><svg ${OI.NS} viewBox="-6 -4 52 132" aria-hidden="true">${OI.man()}<ellipse class="pool" cx="20" cy="121" rx="25" ry="3.6"/></svg><span class="rt">${t}</span></button>`).join('')}</div><div class="role-say">${data.map(([, p], i) => `<p id="rs${i}">${p}</p>`).join('')}</div></div>`);
    rows[0].before(ui); rows.forEach((r) => r.classList.add('sr')); sec.style.position = 'relative'; const btn = $$('.role', ui), say = $$('.role-say p', ui); let cur = -1, call = null, rest = false;
    const show = (i) => { if (i === cur) return; cur = i; btn.forEach((b, j) => { b.classList.toggle('on', j === i); b.setAttribute('aria-pressed', j === i); }); say.forEach((p, j) => p.classList.toggle('on', j === i)); };
    show(0); const step = () => { if (!rest) show((cur + 1) % btn.length); call = gsap.delayedCall(3, step); };
    btn.forEach((b, i) => { OI.point(b, () => { rest = true; show(i); }, () => { rest = false; if (call) call.restart(true); }); b.addEventListener('click', () => { rest = true; show(i); }); });
    if (phone) { const row = $('.role-row', ui); row.addEventListener('scroll', () => { const c = row.scrollLeft + row.clientWidth / 2; let k = 0, best = 1e9; btn.forEach((b, i) => { const d = Math.abs(b.offsetLeft - row.offsetLeft + b.offsetWidth / 2 - c); if (d < best) { best = d; k = i; } }); show(k); }, { passive: true }); return; }
    OI.living(ui, () => { call = gsap.delayedCall(3, step); }, () => call && call.kill(), { host: sec });
  })();

  // ---------- A4 questions that open like doors ----------
  (() => {
    const all = $$('details', m('A4')); all.forEach((d) => { d.dataset.ruled = 1; });
    const close = (d) => { d.classList.remove('is'); const p = $('p', d); gsap.to(p, { height: 0, paddingBottom: 0, duration: .3, ease: 'build', overwrite: true, onComplete: () => { d.open = false; gsap.set(p, { clearProps: 'all' }); p.style.cssText = p.dataset.css; } }); };
    all.forEach((d) => {
      const p = $('p', d); p.dataset.css = p.style.cssText;
      $('summary', d).addEventListener('click', (e) => {
        e.preventDefault(); if (d.classList.contains('is')) { close(d); all.forEach((o) => gsap.to($('summary', o), { opacity: 1, duration: .3 })); return; }
        all.forEach((o) => { if (o !== d && o.classList.contains('is')) close(o); gsap.to($('summary', o), { opacity: o === d ? 1 : .55, duration: .3 }); });
        gsap.killTweensOf(p); p.style.cssText = p.dataset.css; d.open = true; d.classList.add('is'); const sp = SplitText.create(p, { type: 'lines', aria: 'none' }); const h = p.offsetHeight;
        gsap.fromTo(p, { height: 0, overflow: 'hidden' }, { height: h, duration: .45, ease: 'light', onComplete: () => { sp.revert(); p.style.cssText = p.dataset.css; ScrollTrigger.refresh(); } }); gsap.fromTo(sp.lines, { y: 14, opacity: .1 }, { y: 0, opacity: 1, duration: .4, stagger: .05, delay: .06 });
      });
    });
  })();
});
OI.finish();

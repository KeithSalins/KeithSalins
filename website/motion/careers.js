// Careers
OI.scene(({ $, $$, make, clamp, phone, touch, moving }) => {
  if (!moving) return; const m = (k) => $(`[data-m="${k}"]`);
  OI.stair($('img', m('K1')), { climb: true });

  // ---------- K2 two people, one desk ----------
  (() => {
    const sec = m('K2'), grid = sec.firstElementChild, [L, R] = grid.children; const row = (n, f) => Array.from({ length: n }, (_, i) => f(i)).join('');
    const seen = (x, flip) => `<g transform="translate(${x} 474)"><ellipse cx="0" cy="16" rx="58" ry="25" fill="#000"/><path d="M-46 8C-56-30-34-58-18-62M46 8C56-30 34-58 18-62" fill="none" stroke="#000" stroke-width="16" stroke-linecap="round"/><circle cx="0" cy="8" r="23" fill="#000" stroke="#fff" stroke-width="3"/></g>`;
    const code = [[0, 96], [1, 150], [1, 118], [2, 132], [2, 84], [1, 60], [0, 40], [0, 128], [1, 104]]; const led = [['4 Oct', '2,40,000'], ['6 Oct', '86,200'], ['7 Oct', '3,150'], ['8 Oct', '1,12,000'], ['9 Oct', '4,870'], ['11 Oct', '1,50,000']];
    const svg = make(`<svg class="desk" ${OI.NS} viewBox="0 0 620 520" aria-hidden="true" fill="none" stroke="#000" stroke-width="2"><path d="M20 60H600V420H20z" fill="#fff"/><path class="mid" d="M310 60V420"/><g class="code" stroke-width="9" stroke-linecap="butt">${code.map(([d, w], i) => `<path d="M${62 + d * 26} ${104 + i * 30}h${w}"/>`).join('')}</g><g class="led" stroke-width="1.4"><g>${row(7, (i) => `<path d="M348 ${92 + i * 42}H566"/>`)}<path d="M430 92V344"/></g><g stroke="none" fill="#000" font-size="21">${led.map(([a, b], i) => `<text x="352" y="${120 + i * 42}">${a}</text><text x="562" y="${120 + i * 42}" text-anchor="end">${b}</text>`).join('')}</g></g>
<g class="agent"><path d="M206 130H414V350H206z" fill="#000"/><path class="slot" d="M206 240H414" stroke="#fff" stroke-width="1.4"/>${row(4, (i) => `<g class="ent"><path d="M-46-14H46V14H-46z" fill="#fff" stroke="#000"/><path d="M-32 0H12" stroke-width="5"/><path class="ok" d="M22 0l5 6L38-7" stroke-width="3"/></g>`)}</g>${seen(165)}${seen(455)}</svg>`);
    const cell = make('<div class="deskcell"><button type="button" class="deskbtn" aria-pressed="false" aria-label="Put the engineer and the accountant together"></button><p class="desk-say" aria-live="polite"></p></div>'); $('.deskbtn', cell).append(svg); L.after(cell); grid.classList.add('roles3');
    const q = (c) => $(c, svg), Q = (c) => $$(c, svg); const cp = Q('.code path'), lr = Q('.led>g:first-child path'), lt = Q('.led text'), ents = Q('.ent'), oks = Q('.ok'); gsap.set(cp, { drawSVG: '0%' }); gsap.set(lr, { drawSVG: '0%' }); gsap.set(lt, { opacity: 0 }); gsap.set('.agent', { opacity: 0 }); gsap.set(ents, { x: 70, y: 240 }); gsap.set(oks, { opacity: 0 });
    const run = { u: 0 }; const flow = gsap.to(run, { u: 1, duration: 4.6, ease: 'none', repeat: -1, paused: true, onUpdate: () => ents.forEach((e, i) => { const t = (run.u + i / ents.length) % 1; gsap.set(e, { x: 552 - 484 * t, opacity: clamp(Math.min(t, 1 - t) * 14) }); gsap.set(oks[i], { opacity: t > .5 ? 1 : 0 }); }) }); const say = $('.desk-say', cell), db = $('.deskbtn', cell); let now = '', vis = false;
    const set = (s) => {
      if (s === now) return; now = s; const e = s === 'e', a = s === 'a', b = s === 'b'; const o = { overwrite: true };
      gsap.to(cp, { drawSVG: e ? '100%' : b ? '0%' : '0%', duration: .4, stagger: .04, ...o }); gsap.to(lr, { drawSVG: a ? '100%' : '0%', duration: .5, stagger: .03, ...o }); gsap.to(lt, { opacity: a ? 1 : 0, duration: .25, stagger: a ? .035 : 0, delay: a ? .2 : 0, ...o });
      gsap.to(q('.mid'), { drawSVG: b ? '50% 50%' : '0% 100%', duration: .5, ease: 'build', ...o }); gsap.to(q('.agent'), { opacity: b ? 1 : 0, scale: b ? 1 : .8, transformOrigin: '50% 50%', duration: .5, ...o }); b && vis ? flow.play() : flow.pause();
      L.classList.toggle('soft', a); R.classList.toggle('soft', e); db.setAttribute('aria-pressed', b); say.textContent = b ? 'Together, a working agent.' : ''; tabs.forEach((t) => t.setAttribute('aria-pressed', t.dataset.k === s));
    };
    const tabs = []; [[L, 'e'], [R, 'a']].forEach(([c, k]) => { const h = $('h2', c); h.dataset.lit = 0; const b = make(`<button type="button" class="rolebtn" data-k="${k}" aria-pressed="false"></button>`); h.dataset.role = k; if (!touch) OI.point(c, () => set(k), () => {}); c.addEventListener('click', () => set(k)); });
    OI.point(db, () => set('b'), () => {}); db.addEventListener('click', () => set(touch && now === 'b' ? 'e' : 'b'));
    [L, R].forEach((c) => { c.tabIndex = 0; $$('li', c).forEach((l) => { l.classList.add('ticked'); l.insertAdjacentHTML('beforeend', `<svg ${OI.NS} viewBox="0 0 22 18" width="22" height="18" fill="none" stroke="#000" stroke-width="1.8" aria-hidden="true"><path d="M2 10l6 6L20 2"/></svg>`); const t = $('svg path', l); gsap.set(t, { drawSVG: '0%' }); OI.once(l, () => gsap.to(t, { drawSVG: '100%', duration: .4, delay: .5 + 0.25 * [...l.parentElement.children].indexOf(l), ease: 'build' }), 'top 88%'); }); });
    OI.living(cell, () => { vis = true; if (now === 'b') flow.play(); }, () => { vis = false; flow.pause(); });
    OI.once(cell, () => gsap.timeline().call(set, ['e'], .2).call(() => now === 'e' && set('a'), null, 1.8).call(() => now === 'a' && set('b'), null, 3.4), 'top 55%');
  })();

  // ---------- K3 something you fixed ----------
  (() => { const h = $('h2', m('K3')); h.dataset.lit = 1; h.innerHTML = h.textContent.replace('fixed.', '<span class="fixed">fixed.</span>'); const f = $('.fixed', h); h.style.color = '#3a3a3a'; gsap.set(f, { rotation: 7, y: 7, transformOrigin: '0% 80%' });
    const hand = make(`<svg class="nudge" ${OI.NS} viewBox="0 0 70 60" aria-hidden="true"><path d="M69 21H42C38 21 36 19 33 17L8 11C3 10 1 16 6 18L24 25 10 27C5 28 5 34 10 34L13 34C9 36 11 42 16 41L19 41C16 44 19 49 24 48L43 45C49 44 53 42 58 42H69z" fill="#fff"/></svg>`); f.append(hand); gsap.set(hand, { x: 120, opacity: 0 });
    const fix = () => gsap.timeline().to(hand, { x: 0, opacity: 1, duration: .5, ease: 'light' }).to(f, { rotation: 0, y: 0, duration: .45, ease: 'build' }, .42).to(hand, { x: 90, opacity: 0, duration: .45, ease: 'build' }, 1.05); let done = false;
    OI.once(h, () => { gsap.to(h, { color: '#fff', duration: .9 }); gsap.delayedCall(1.1, () => fix().call(() => { done = true; })); }, 'top 74%'); h.addEventListener('pointerenter', () => done && gsap.to(f, { rotation: 7, y: 7, duration: .35 })); h.addEventListener('pointerleave', () => done && fix()); })();
});
OI.finish();

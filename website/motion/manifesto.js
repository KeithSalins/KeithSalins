// Manifesto. Almost still.
OI.scene(({ $, $$, make, clamp, mix, phone, moving }) => {
  if (!moving) return; const m = (k) => $(`[data-m="${k}"]`);
  const sec = m('M1'), mani = $('.mani', sec), paras = $$('.mani > div > p', sec);

  // ---------- M1 the hour hand ----------
  const hand = make('<div class="hour" aria-hidden="true"><div class="hour-fix"><i></i></div></div>'); if (phone) { sec.style.position = 'relative'; sec.append(hand); } else { const label = mani.firstElementChild; const cell = document.createElement('div'); cell.className = 'hour-cell'; label.replaceWith(cell); cell.append(label, hand); }
  const line = $('i', hand); const turn = gsap.quickTo(line, 'rotation', { duration: .5, ease: 'light' });
  ScrollTrigger.create({ trigger: sec, start: 'top top', end: 'bottom 60%', onUpdate: (s) => turn(s.progress * 360) });

  // ---------- M2 read by lamplight ----------
  const lamp = () => { const y = innerHeight * .45; const bottom = sec.getBoundingClientRect().bottom; paras.forEach((p) => { const r = p.getBoundingClientRect(); if (r.bottom < -200 || r.top > innerHeight + 200) return; const d = y < r.top ? r.top - y : y > r.bottom ? y - r.bottom : 0; const k = clamp(d / (innerHeight * .2)); const v = Math.round(mix(0, 156, k * k * (3 - 2 * k))); p.style.color = `rgb(${v},${v},${v})`; }); };
  ScrollTrigger.create({ trigger: mani, start: 'top bottom', end: 'bottom top', onUpdate: lamp, onRefresh: lamp });

  // ---------- M3 the turn ----------
  const h = $('h2', m('M3')), a = $('a', m('M3')); h.dataset.lit = 1; h.innerHTML = h.textContent.replace(/^(.*?\.) (.*)$/, '<span>$1</span> <span>$2</span>'); const [one, two] = h.children; gsap.set([one, two], { color: '#3a3a3a' }); a.classList.add('drawn');
  OI.once(h, () => gsap.timeline().to(one, { color: '#fff', duration: .9 }).to(one, { color: '#6b6b6b', duration: .9 }, 1.7).to(two, { color: '#fff', duration: .9 }, 1.7).call(() => a.classList.add('on'), null, 2.6), 'top 76%');
});
OI.finish();

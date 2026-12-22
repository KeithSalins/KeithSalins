// Contact
OI.scene(({ $, $$, make, phone, moving, calm }) => {
  // ---------- T1 four doors ----------
  const rows = $$('.rt'); const list = rows[0].parentElement; list.classList.add('doors');
  if (moving) {
    rows.forEach((r) => { r.dataset.ruled = 1; r.append(make('<i class="beam-in" aria-hidden="true"></i>')); r.style.opacity = 1; });
    if (phone) rows.forEach((r) => { const set = () => { r.querySelector('.beam-in').style.top = r.querySelector('.go').offsetTop - 3 + 'px'; }; set(); new ResizeObserver(set).observe(r); });
    const open = (r) => { rows.forEach((o) => { o.classList.toggle('open', o === r); o.classList.toggle('shy', !!r && o !== r); }); };
    if (phone) { rows.forEach((r) => ScrollTrigger.create({ trigger: r, start: 'top 52%', end: 'bottom 52%', onToggle: (s) => { if (s.isActive) open(r); else if (r.classList.contains('open')) open(null); } })); } else rows.forEach((r) => OI.point(r, () => open(r), () => open(null)));
    const full = make('<div class="flood" aria-hidden="true"></div>'); document.body.append(full); addEventListener('pageshow', (e) => { if (e.persisted) { gsap.set(full, { visibility: 'hidden' }); open(null); } });
    rows.forEach((r) => r.addEventListener('click', (e) => { const href = r.getAttribute('href'); if (/^mailto/.test(href) || e.metaKey || e.ctrlKey || e.shiftKey || e.button) return; e.preventDefault(); const b = r.querySelector('.beam-in').getBoundingClientRect(), w = innerWidth, h = innerHeight; const at = (x0, x1, y0, y1) => { const k = (y1 - y0) * .532; return `polygon(${x0 + k / 2}px ${y0}px,${x1 + k / 2}px ${y0}px,${x1 - k / 2}px ${y1}px,${x0 - k / 2}px ${y1}px)`; };
      gsap.set(full, { visibility: 'visible' }); gsap.fromTo(full, { clipPath: at(b.left, b.right, b.top, b.bottom) }, { clipPath: at(-h, w + h, -60, h + 60), duration: .55, ease: 'build', onComplete: () => { location.href = r.href; } }); }));
  }
  // ---------- T2 the pavilion, already lit ----------
  const img = $('[data-m="T2"]'); if (moving) OI.pavilion(img, { lit: true, people: 1, host: img.parentElement });
});
OI.finish();

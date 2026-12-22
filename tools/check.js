// Opens every page in one mode, scrolls it and reports anything wrong.
// node tools/check.js <base url> <desktop|phone|calm|nojs|keys> <folder for pictures> [page ...]
const { chromium } = require('playwright');
(async () => {
  const [base, mode, out, ...only] = process.argv.slice(2);
  const pages = only.length ? only : ['index', 'approach', 'work', 'firms', 'godfrey', 'manifesto', 'company', 'careers', 'contact', 'discuss', 'privacy', 'terms', '404'];
  const phone = mode === 'phone'; const b = await chromium.launch();
  await Promise.all(Array.from({ length: 2 }, async () => {
    for (let name; (name = pages.shift());) {
      const c = await b.newContext({ viewport: phone ? { width: 390, height: 844 } : { width: 1440, height: 900 }, hasTouch: phone, isMobile: phone, reducedMotion: mode === 'calm' ? 'reduce' : 'no-preference', javaScriptEnabled: mode !== 'nojs' });
      const p = await c.newPage(); const bad = []; let bytes = 0;
      p.on('pageerror', (e) => bad.push('error ' + e.message)); p.on('console', (m) => ['error', 'warning'].includes(m.type()) && bad.push(m.text())); p.on('response', async (r) => { if (r.status() >= 400) bad.push(r.status() + ' ' + r.url()); bytes += +(r.headers()['content-length'] || 0); });
      await p.goto(`${base}/${name}.html`); await p.waitForTimeout(900);
      const H = await p.evaluate('document.documentElement.scrollHeight'); const vh = phone ? 844 : 900; const N = Math.ceil(H / (vh * .5));
      if (mode === 'keys') {
        const lost = []; let prev = null; for (let i = 0; i < 90; i++) { await p.keyboard.press('Tab'); await p.waitForTimeout(60); const s = await p.evaluate(() => { const e = document.activeElement; if (!e || e === document.body) return null; const r = e.getBoundingClientRect(), k = getComputedStyle(e); return { t: (e.innerText || e.getAttribute('aria-label') || e.id || e.tagName).trim().slice(0, 40), seen: r.width > 0 && r.bottom > 0 && r.top < innerHeight, ring: k.outlineStyle !== 'none' || e.matches('input,textarea,[tabindex="-1"]') }; }); if (!s) break; if (!s.seen || !s.ring) lost.push(s.t + (s.seen ? '' : ' (off screen)') + (s.ring ? '' : ' (no outline)')); prev = s; }
        if (lost.length) bad.push('focus: ' + lost.join(' | ')); console.log(name.padEnd(10), bad.length ? '\n   ' + bad.join('\n   ') : 'ok'); await c.close(); continue;
      }
      const shots = []; for (let i = 0; i <= N; i++) { if (mode === 'nojs') await p.mouse.wheel(0, vh * .5); else await p.evaluate((y) => (window.OI && OI.lenis ? OI.lenis.scrollTo(y, { immediate: true }) : scrollTo(0, y)), i * vh * .5); await p.waitForTimeout(mode === 'calm' || mode === 'nojs' ? 60 : 420); if (i % 2 === 0 && shots.length < 24) { const f = `${out}/${mode}-${name}-${String(shots.length).padStart(2, '0')}.png`; await p.screenshot({ path: f }); shots.push(f); } }
      if (mode !== 'nojs') { await p.waitForTimeout(1500); const r = await p.evaluate(() => { const o = []; const w = document.documentElement.scrollWidth - innerWidth; if (w > 0) o.push('wider than the screen by ' + w); const dim = new Set(); document.querySelectorAll('h1,h2,h3,p,li,a,span,button').forEach((e) => { if (!e.childNodes.length || ![...e.childNodes].some((n) => n.nodeType === 3 && n.data.trim()) || e.closest('.sr,[hidden],[aria-hidden=true],.sheet') || !e.offsetWidth) return; let a = 1; for (let q = e; q; q = q.parentElement) a *= +getComputedStyle(q).opacity; if (a < .3) dim.add(e.textContent.trim().slice(0, 40)); }); if (dim.size) o.push('faint: ' + [...dim].join(' | ')); return o; }); bad.push(...r); }
      console.log(name.padEnd(10), H + 'px', (bytes / 1e6).toFixed(2) + 'MB', bad.length ? '\n   ' + [...new Set(bad)].join('\n   ') : 'ok'); await c.close();
    }
  })); await b.close();
})();

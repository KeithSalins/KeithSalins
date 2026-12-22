// Scenes used on more than one page. Each one is built over the finished picture,
// and the picture itself stays in the page for anyone without scripts or with reduced motion.
(() => {
  const OI = window.OI; if (!OI) return;
  const { $, $$, make, clamp, mix, pic, stage, phone } = OI;
  const lay = (st, kids = [], css = '') => { const d = make('<div class="lay"></div>'); d.style.cssText = `width:${st.W}px;height:${st.H}px;${css}`; kids.forEach((k) => d.append(k)); st.st.append(d); return d; };
  const whole = (st, name) => pic(name, [0, 0, st.W, st.H]);
  OI.lay = lay; OI.whole = whole;

  // ---------- the stair (H3b, K1): bars of sun travel down it, people climb ----------
  OI.stair = (img, { climb = false } = {}) => {
    const st = stage(img, 2200, 1240); const V = [900, 345];
    OI.near(st.box, () => {
      const base = whole(st, 'stair-shade'), fl = whole(st, 'stair-sun-floor'), wl = whole(st, 'stair-sun-wall');
      const pair = pic('stair-pair', [847, 520, 91, 115]), one = pic('stair-one', [1117, 601, 59, 139]);
      OI.ready([base, fl, wl, pair, one]).then(() => {
        lay(st, [base]);
        lay(st, [fl], 'mix-blend-mode:screen;mix-blend-mode:plus-lighter;clip-path:polygon(700px 345px,870px 594px,1101px 919px,1345px 1262px,2300px 1262px,2300px 345px)');
        lay(st, [wl], 'mix-blend-mode:screen;mix-blend-mode:plus-lighter'); lay(st, [pair, one]);
        [fl, wl].forEach((e) => { e.style.transformOrigin = '0 0'; });
        // walking up the stair: smaller, and towards the top
        const go = (p) => {
          const k = (p - .5) * (climb ? 1.5 : 1.1);
          fl.style.transform = OI.corridor(V[0], V[1], [0, 1], .00056, k); wl.style.transform = OI.corridor(V[0], V[1], [1, 0], .00031, k);
          const c = climb ? (p - .5) * 1.4 : (p - .5) * .5; const f = 1 / (1 + c * .32);
          [[pair, 892, 632], [one, 1146, 738]].forEach(([e, x, y]) => { const bob = climb ? Math.abs(Math.sin(p * 34 + x)) * 2.4 : 0; e.style.transformOrigin = `${x - parseFloat(e.style.left)}px ${y - parseFloat(e.style.top)}px`; e.style.transform = `translate(${(V[0] - x) * (1 - f)}px,${(240 - y) * (1 - f) * .62 - bob}px) scale(${f})`; });
        };
        st.trigger = climb ? OI.scrub(st.box, (p) => go(.5 + p), 'top top', 'bottom top') : OI.scrub(st.box, go); go(st.trigger.progress + (climb ? .5 : 0));
      });
    });
    return st;
  };

  // ---------- the pavilion (H8, T2): bays light from the centre, people walk, the water moves ----------
  OI.pavilion = (img, { lit = false, people = 4, host } = {}) => {
    const st = stage(img, 2600, 1300);
    const posts = [476, 564, 655, 747, 839, 930, 1022, 1114, 1205, 1297, 1388, 1480, 1571, 1663, 1754, 1846, 1937, 2029, 2140];
    const S = phone ? .5 : .65, X0 = 380, Y0 = 740, W = 1840, HH = 520, FEET = 973, MIR = 1002;
    const cv = document.createElement('canvas'); cv.width = W * S; cv.height = HH * S; cv.style.cssText = `left:${X0}px;top:${Y0}px;width:${W}px;height:${HH}px`;
    const c = cv.getContext('2d'); const off = whole(st, 'pav-off'), on = new Image(); on.src = OI.base + 'images/scenes/pav-lit.webp';
    const bays = posts.slice(0, -1).map((x, i) => ({ x, w: posts[i + 1] - x, a: lit ? 1 : 0, r: lit ? 1 : 0, d: Math.abs(i - 8.5) }));
    const walkers = Array.from({ length: people }, (_, i) => ({ o: (i * .37 + .12) % 1, dir: i % 2 ? -1 : 1, h: 43 + (i * 7) % 5 }));
    const door = { t: 0 }; let time = 0, tick = null;
    const body = (g, x, y, h, ph, front) => { // one dark figure, feet at y
      const u = h / 100; g.save(); g.translate(x, y); g.scale(u, u); g.beginPath(); g.ellipse(0, -92, 5, 7.5, 0, 0, 7); g.fill();
      g.beginPath(); g.moveTo(-9, -80); g.quadraticCurveTo(0, -86, 9, -80); g.lineTo(8, -46); g.lineTo(-8, -46); g.closePath(); g.fill();
      const s = Math.sin(ph) * (front ? 3 : 13); g.lineCap = 'round'; g.lineWidth = 7; g.beginPath(); g.moveTo(-1, -50); g.lineTo(s * .5 + (front ? -4 : 0), -25); g.lineTo(s + (front ? -4 : 0), -2); g.moveTo(1, -50); g.lineTo(-s * .5 + (front ? 4 : 0), -25); g.lineTo(-s + (front ? 4 : 0), -2); g.stroke();
      g.lineWidth = 4.4; g.beginPath(); g.moveTo(-8, -77); g.lineTo(-9 - s * .4, -50); g.moveTo(8, -77); g.lineTo(9 + s * .4, -50); g.stroke(); g.restore();
    };
    const top = document.createElement('canvas'); top.width = cv.width; top.height = cv.height; const t = top.getContext('2d');
    const draw = () => {
      const k = on.naturalWidth / 2600; t.setTransform(1, 0, 0, 1, 0, 0); t.clearRect(0, 0, top.width, top.height); t.setTransform(S, 0, 0, S, -X0 * S, -Y0 * S);
      const cut = 986;
      for (const b of bays) {
        if (b.a > 0) { t.globalAlpha = b.a; t.drawImage(on, b.x * k, Y0 * k, b.w * k, (cut - Y0) * k, b.x, Y0, b.w, cut - Y0); }
        if (b.r > 0) { t.globalAlpha = b.r; t.drawImage(on, b.x * k, cut * k, b.w * k, (Y0 + HH - cut) * k, b.x, cut, b.w, Y0 + HH - cut); }
      }
      t.globalAlpha = 1; t.fillStyle = t.strokeStyle = '#070707';
      const show = clamp(bays[8].a);
      walkers.forEach((w, i) => {
        const u = (time / 12 + w.o) % 1; let x = mix(462, 2150, w.dir > 0 ? u : 1 - u), h = w.h, ph = time / 12 * Math.PI * 2 * 11 + i, fr = false;
        if (i === 0 && door.t > 0) { x = mix(x, 1343, door.t); h *= 1 + door.t * .22; fr = door.t > .5; }
        t.globalAlpha = show; body(t, x, FEET, h, ph, fr);
        t.save(); t.globalAlpha = show * .7; t.translate(0, MIR); t.scale(1, -1); body(t, x, 0, h, ph, fr); t.restore();
      });
      t.globalAlpha = 1; c.clearRect(0, 0, cv.width, cv.height); const wl = Math.round((MIR - Y0) * S);
      c.drawImage(top, 0, 0, top.width, wl, 0, 0, top.width, wl);
      // the water: thin strips, each pushed a little sideways. Whole waves per loop, so there is no join
      const w2 = Math.PI * 2 / 12;
      for (let y = wl; y < top.height; y += 2) { const d = (y - wl) / S; const a = Math.min(2.6, d / 46); const s = (Math.sin(d * .062 - time * w2 * 6) + .5 * Math.sin(d * .025 + time * w2 * 3)) * a * S; c.drawImage(top, 0, y, top.width, 2, s, y, top.width, 2); }
    };
    OI.near(st.box, () => Promise.all([OI.ready([off]), on.decode().catch(() => {})]).then(() => {
      lay(st, [off, cv]); draw();
      const wake = () => {
        if (lit) return; const tl = gsap.timeline({ onUpdate: draw });
        bays.forEach((b) => { tl.to(b, { a: 1, duration: .5, ease: 'power2.out' }, .15 + b.d * .17).to(b, { r: 1, duration: .7, ease: 'power2.out' }, .42 + b.d * .17); });
      };
      ScrollTrigger.create({ trigger: st.box, start: 'top 70%', once: true, onEnter: wake });
      const step = (now, dt) => { time = (time + Math.min(dt, 60) / 1000) % 12; draw(); };
      OI.living(st.box, () => gsap.ticker.add(step), () => gsap.ticker.remove(step), { host: host || st.box });
    }));
    st.invite = (yes) => gsap.to(door, { t: yes ? 1 : 0, duration: yes ? 1.6 : 1.2, ease: 'power1.inOut' });
    return st;
  };

  // ---------- the room with the table (G1, D1): the sun climbs in ----------
  // reach runs from 0 (early, a bar of light by the wall) to 1 (the light the picture was made in)
  OI.table = (img) => {
    const st = stage(img, 2200, 1200); const api = { st, reach: 0, sway: 0 };
    const base = whole(st, 'table-shade'), sun = whole(st, 'table-sun'), chair = pic('table-chair', [979, 759, 121, 179]);
    api.set = () => {
      if (!api.sun) return; const r = api.reach; const e = mix(340, 2500, r);
      api.sun.style.clipPath = `polygon(-60px -60px,${e + 420}px -60px,${e - 260}px 1260px,-60px 1260px)`; sun.style.opacity = mix(.62, 1, clamp(r * 1.3)); sun.style.transform = `translate(${mix(-46, 0, r) + api.sway}px,${mix(-8, 0, r)}px)`;
      api.dark.style.opacity = mix(.34, 0, r);
    };
    api.go = Promise.all([OI.ready([base, sun, chair])]).then(() => {
      lay(st, [base]); api.dark = lay(st, [], 'background:#000;opacity:.3'); api.sun = lay(st, [sun], 'mix-blend-mode:screen;mix-blend-mode:plus-lighter'); lay(st, [chair]); api.chair = chair; api.set();
    });
    api.to = (reach, duration = 1.4, ease = 'light') => { if (!OI.moving) { api.reach = reach; return api.go.then(api.set); } return gsap.to(api, { reach, duration, ease, onUpdate: api.set, overwrite: 'auto' }); };
    // someone is coming: the empty chair is drawn back from the table
    api.pull = () => gsap.to(chair, { x: -46, y: 15, scale: 1.045, duration: OI.moving ? 1.3 : 0, ease: 'build', transformOrigin: '50% 100%' });
    return api;
  };

  // ---------- the city (H7, F1) ----------
  OI.city = {
    W: 2400, H: 1170,
    // one building inked solid for Godfrey, and an empty plot beside it
    plan: (o = {}) => `<svg ${OI.NS} viewBox="0 0 2400 1170" width="2400" height="1170"><g class="gf" fill="#0b0b0b"><path d="M1796 821L1832 821V785L1865 785L1868 686h5L1876 785L1907 784L1909 820L1957 818L1965 958L1812 959L1798 953z"/></g><g class="gfw" fill="#EDEDED" opacity="0">${Array.from({ length: 12 }, (_, i) => `<path d="M${1822 + (i % 4) * 35} ${842 + Math.floor(i / 4) * 37}h17v19h-17z"/>`).join('')}</g><path d="M1976 958V648H2088V958z" fill="${o.bg || '#EDEDED'}" class="ground"/><path class="plot" d="M1976 958V648H2088V958z" fill="none" stroke="#0b0b0b" stroke-width="3" stroke-dasharray="2 9" stroke-linecap="round"/><g class="yours" fill="none" stroke="#0b0b0b" stroke-width="2.6">${Array.from({ length: 7 }, (_, i) => { const y = 958 - (i + 1) * 44.3; return `<g class="fl"><path d="M1976 ${y + 44.3}V${y}H2088V${y + 44.3}"/>${[0, 1, 2, 3].map((j) => `<path d="M${1986 + j * 26} ${y + 11}h15v22h-15z" fill="#0b0b0b"/>`).join('')}</g>`; }).join('')}</g></svg>`,
  };
})();

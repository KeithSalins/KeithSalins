// Keeps the interactive parts of each page in step with their state.
class DCLogic {
  constructor() { this.props = {}; }
  setState(o) { this.state = { ...this.state, ...o }; this.paint && this.paint(); }
}
function start(Component) {
  const page = new Component();
  const root = document.getElementById('top');
  const all = (s) => [...root.querySelectorAll(s)];
  const get = (v, path) => path.split('.').reduce((o, k) => (o == null ? o : o[k]), v);
  const show = (x) => (x == null ? '' : String(x));
  const ifs = all('[data-if]'), texts = all('[data-t]');
  const bound = [], wired = [];
  for (const el of root.querySelectorAll('*')) for (const a of [...el.attributes]) {
    if (a.name.startsWith('data-b-')) bound.push([el, a.name.slice(7), a.value]);
    if (a.name.startsWith('data-on-')) wired.push([el, a.name.slice(8), a.value]);
  }
  let vals = {};
  page.paint = () => {
    vals = page.renderVals();
    ifs.forEach((el) => { el.hidden = !get(vals, el.dataset.if); });
    texts.forEach((el) => { const t = show(get(vals, el.dataset.t)); if (el.textContent !== t) el.textContent = t; });
    bound.forEach(([el, name, tpl]) => {
      const whole = tpl.match(/^\[\[([^\]]+)\]\]$/);
      const v = whole ? get(vals, whole[1]) : tpl.replace(/\[\[([^\]]+)\]\]/g, (_, p) => show(get(vals, p)));
      if (name === 'disabled') el.disabled = !!v;
      else if (name === 'value') { if (el.value !== show(v)) el.value = show(v); }
      else el.setAttribute(name, show(v));
    });
  };
  wired.forEach(([el, ev, path]) => el.addEventListener(ev, (e) => { const f = get(vals, path); if (typeof f === 'function') f(e); }));
  page.paint();
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && page.state.menu) page.setState({ menu: false }); });
}

type Kid = Node | string | number | null | undefined | false | Kid[];
type Props = Record<string, any>;
/** Tiny element factory: h('div.card', { onclick }, ...children). */
export function h<T extends HTMLElement = HTMLElement>(sel: string, props?: Props | Kid, ...kids: Kid[]): T {
  const [tag, ...cls] = sel.split('.'), e = document.createElement(tag || 'div') as unknown as T; if (cls.length) e.className = cls.join(' ');
  if (props instanceof Node || typeof props !== 'object' || props === null || Array.isArray(props)) kids.unshift(props as Kid); else for (const k in props) { const v = props[k]; if (v === undefined || v === null) continue; if (k.startsWith('on')) (e as any)[k] = v; else if (k === 'style') for (const s in v) e.style.setProperty(s, String(v[s])); else if (k in e && k !== 'list') (e as any)[k] = v; else e.setAttribute(k, String(v)); }
  const add = (q: Kid) => { if (Array.isArray(q)) q.forEach(add); else if (q !== null && q !== undefined && q !== false) e.append(q instanceof Node ? q : String(q)); }; kids.forEach(add); return e;
}
export const hex = (n: number) => '#' + n.toString(16).padStart(6, '0');
export const lin = (c: [number, number, number]) => `rgb(${c.map((v) => Math.round(255 * (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055))).join(',')})`;
export const css = (e: HTMLElement, k: string, v: string | number) => e.style.setProperty(k, String(v));
export const on = (e: Element, c: string, v: boolean) => e.classList.toggle(c, v);
/** Restart a CSS animation class. */
export function bump(e: HTMLElement, c: string) { e.classList.remove(c); void e.offsetWidth; e.classList.add(c); }

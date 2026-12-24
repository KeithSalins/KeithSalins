import * as THREE from 'three';
import { clamp, damp } from '../core/math';

export type Quality = 'low' | 'medium' | 'high' | 'ultra';
export interface Preset { scale: number; msaa: number; shadow: number; reflect: number; ao: boolean; bloom: number; particles: number; crowd: number; dof: boolean; weather: number }
export const PRESETS: Record<Quality, Preset> = {
  low: { scale: 0.75, msaa: 0, shadow: 1024, reflect: 0, ao: false, bloom: 3, particles: 0.4, crowd: 0.35, dof: false, weather: 0.35 },
  medium: { scale: 0.9, msaa: 2, shadow: 1024, reflect: 0.35, ao: false, bloom: 4, particles: 0.7, crowd: 0.65, dof: false, weather: 0.65 },
  high: { scale: 1, msaa: 4, shadow: 2048, reflect: 0.5, ao: true, bloom: 5, particles: 1, crowd: 1, dof: true, weather: 1 },
  ultra: { scale: 1.25, msaa: 4, shadow: 4096, reflect: 0.75, ao: true, bloom: 6, particles: 1.3, crowd: 1, dof: true, weather: 1.2 },
};
const VS = /* glsl */ `varying vec2 v; void main(){ v = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`;
const pass = (fs: string, u: Record<string, any>, defines: Record<string, any> = {}) => new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: fs, uniforms: Object.fromEntries(Object.entries(u).map(([k, x]) => [k, { value: x }])), depthTest: false, depthWrite: false, defines });

export interface Grade { exposure: number; contrast: number; sat: number; lift: THREE.Vector3; gain: THREE.Vector3; vignette: number; bloom: number; haze: number }
export const defaultGrade = (): Grade => ({ exposure: 1, contrast: 1.06, sat: 1.05, lift: new THREE.Vector3(0, 0, 0), gain: new THREE.Vector3(1, 1, 1), vignette: 0.32, bloom: 0.5, haze: 0 });

/**
 * HDR frame pipeline: half-res planar reflection -> multisampled half-float scene -> depth-based AO -> bloom chain -> grade.
 * Scene shading stays linear until the final pass, which is the only place tone mapping happens.
 */
export class Engine {
  readonly gl: THREE.WebGLRenderer; readonly scene = new THREE.Scene(); readonly camera = new THREE.PerspectiveCamera(27, 16 / 9, 0.3, 900);
  quality: Quality = 'high'; preset: Preset = { ...PRESETS.high }; dyn = 1; autoRes = true; private w = 1; private h = 1;
  private hdr!: THREE.WebGLRenderTarget; private ao!: THREE.WebGLRenderTarget; private ao2!: THREE.WebGLRenderTarget; private mips: THREE.WebGLRenderTarget[] = []; refl!: THREE.WebGLRenderTarget;
  private quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); private qs = new THREE.Scene(); private qc = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  grade = defaultGrade(); fx = { radial: 0, chroma: 0, flash: 0, flashCol: new THREE.Color(1, 1, 1), desat: 0, cx: 0.5, cy: 0.5, dof: 0, focus: 7, fade: 0, bars: 0 };
  private mAO; private mBlur; private mDown; private mUp; private mFinal; private mirror = new THREE.PerspectiveCamera(); reflMatrix = new THREE.Matrix4(); reflectOn = true;
  noReflect: THREE.Object3D[] = []; reflectionHook: ((on: boolean) => void) | null = null;
  frameMs = 16; private slowT = 0; private fastT = 0; private lastT = 0; time = 0; info = { calls: 0, tris: 0, points: 0 };

  constructor(readonly canvas: HTMLCanvasElement) {
    this.gl = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', stencil: false, depth: false });
    this.gl.toneMapping = THREE.NoToneMapping; this.gl.outputColorSpace = THREE.LinearSRGBColorSpace; this.gl.shadowMap.enabled = true; this.gl.shadowMap.type = THREE.PCFShadowMap; this.gl.autoClear = true; this.gl.info.autoReset = false;
    this.qs.add(this.quad); this.quad.frustumCulled = false;
    const NOISE = 'float h1(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }';
    this.mAO = pass(/* glsl */ `varying vec2 v; uniform sampler2D tD; uniform mat4 iP; uniform vec2 px; uniform float proj; ${NOISE}
      vec3 vp(vec2 u){ float d = texture2D(tD, u).x; vec4 q = iP * vec4(vec3(u, d) * 2.0 - 1.0, 1.0); return q.xyz / q.w; }
      void main(){ vec3 P = vp(v); if (-P.z > 60.0) { gl_FragColor = vec4(1.0, 0.0, 0.0, 1.0); return; }
        vec3 a = vp(v + vec2(px.x, 0.0)) - P, b = P - vp(v - vec2(px.x, 0.0)), c = vp(v + vec2(0.0, px.y)) - P, d = P - vp(v - vec2(0.0, px.y));
        vec3 N = normalize(cross(abs(a.z) < abs(b.z) ? a : b, abs(c.z) < abs(d.z) ? c : d)); float R = 0.42, rp = min(R * proj / -P.z, 0.16), rot = h1(gl_FragCoord.xy) * 6.283, s = 0.0;
        for (int i = 0; i < 12; i++) { float k = (float(i) + 0.5) / 12.0, an = float(i) * 2.399 + rot; vec3 q = vp(v + vec2(cos(an), sin(an) * px.y / px.x) * rp * k) - P; float dd = dot(q, q); s += max(0.0, dot(q, N) - 0.012 * -P.z * 0.12) / (dd + 0.012) * max(0.0, 1.0 - dd / (R * R)); }
        gl_FragColor = vec4(clamp(1.0 - s * 0.05, 0.0, 1.0), -P.z / 60.0, 0.0, 1.0); }`, { tD: null, iP: new THREE.Matrix4(), px: new THREE.Vector2(), proj: 1 });
    this.mBlur = pass(/* glsl */ `varying vec2 v; uniform sampler2D t; uniform vec2 d; void main(){ vec2 c = texture2D(t, v).xy; float s = c.x, w = 1.0; for (int i = -3; i <= 3; i++) { if (i == 0) continue; vec2 q = texture2D(t, v + d * float(i)).xy; float k = exp(-float(i * i) * 0.16) * max(0.0, 1.0 - abs(q.y - c.y) * 260.0); s += q.x * k; w += k; } gl_FragColor = vec4(s / w, c.y, 0.0, 1.0); }`, { t: null, d: new THREE.Vector2() });
    this.mDown = pass(/* glsl */ `varying vec2 v; uniform sampler2D t; uniform vec2 px; uniform float first; vec3 s(vec2 o){ vec3 c = texture2D(t, v + o * px).rgb; return min(c, vec3(24.0)); }
      void main(){ vec3 c = s(vec2(0.0)) * 0.125 + (s(vec2(-2.0, 2.0)) + s(vec2(2.0, 2.0)) + s(vec2(-2.0, -2.0)) + s(vec2(2.0, -2.0))) * 0.03125 + (s(vec2(0.0, 2.0)) + s(vec2(0.0, -2.0)) + s(vec2(2.0, 0.0)) + s(vec2(-2.0, 0.0))) * 0.0625 + (s(vec2(-1.0, 1.0)) + s(vec2(1.0, 1.0)) + s(vec2(-1.0, -1.0)) + s(vec2(1.0, -1.0))) * 0.125;
        if (first > 0.5) { float l = max(c.r, max(c.g, c.b)), k = max(l - 0.85, 0.0); k = k * k / (k + 0.7); c *= k / max(l, 1e-4); } gl_FragColor = vec4(c, 1.0); }`, { t: null, px: new THREE.Vector2(), first: 0 });
    this.mUp = pass(/* glsl */ `varying vec2 v; uniform sampler2D t; uniform vec2 px; uniform float k; void main(){ vec3 c = texture2D(t, v).rgb * 4.0; c += (texture2D(t, v + px * vec2(1.0, 0.0)).rgb + texture2D(t, v - px * vec2(1.0, 0.0)).rgb + texture2D(t, v + px * vec2(0.0, 1.0)).rgb + texture2D(t, v - px * vec2(0.0, 1.0)).rgb) * 2.0; c += texture2D(t, v + px).rgb + texture2D(t, v - px).rgb + texture2D(t, v + px * vec2(1.0, -1.0)).rgb + texture2D(t, v + px * vec2(-1.0, 1.0)).rgb; gl_FragColor = vec4(c / 16.0 * k, 1.0); }`, { t: null, px: new THREE.Vector2(), k: 1 });
    this.mUp.blending = THREE.AdditiveBlending; this.mUp.transparent = true;
    this.mFinal = pass(/* glsl */ `varying vec2 v; uniform sampler2D tS, tB, tA, tD, tM; uniform vec2 res, ctr; uniform float time, exposure, contrast, sat, vig, bloom, radial, chroma, flash, desat, dof, focus, fade, bars, aoOn, near, far; uniform vec3 lift, gain, flashCol; ${NOISE}
      vec3 aces(vec3 x){ const mat3 A = mat3(0.59719, 0.07600, 0.02840, 0.35458, 0.90834, 0.13383, 0.04823, 0.01566, 0.83777), B = mat3(1.60475, -0.10208, -0.00327, -0.53108, 1.10813, -0.07276, -0.07367, -0.00605, 1.07602); x = A * x; x = (x * (x + 0.0245786) - 0.000090537) / (x * (0.983729 * x + 0.4329510) + 0.238081); return clamp(B * x, 0.0, 1.0); }
      float lin(vec2 u){ float d = texture2D(tD, u).x; return near * far / (far - d * (far - near)); }
      vec3 smp(vec2 u){ vec3 c = texture2D(tS, u).rgb; if (dof > 0.001) { float z = lin(u); float k = clamp((z - focus * 1.45) / (focus * 3.2), 0.0, 1.0) * dof; if (k > 0.003) { vec3 b = vec3(0.0); float r = k * 5.5; for (int i = 0; i < 10; i++) { float a = float(i) * 2.399, q = sqrt((float(i) + 0.5) / 10.0) * r; vec2 o = vec2(cos(a), sin(a)) * q / res; b += lin(u + o) > focus * 1.3 ? min(texture2D(tS, u + o).rgb, vec3(12.0)) : c; } c = mix(c, b / 10.0, min(1.0, k * 3.0)); } } return c; }
      void main(){ vec2 u = v, d = u - ctr; vec3 c; float r2 = dot(v - 0.5, v - 0.5);
        if (radial > 0.002) { c = vec3(0.0); float j = h1(gl_FragCoord.xy + time); for (int i = 0; i < 9; i++) { float k = (float(i) + j) / 9.0; c += texture2D(tS, u - d * k * radial * smoothstep(0.05, 0.5, length(d))).rgb; } c /= 9.0; } else c = smp(u);
        if (chroma > 0.0005) { vec2 o = (v - 0.5) * r2 * chroma * 4.0; c.r = mix(c.r, texture2D(tS, u + o).r, 0.9); c.b = mix(c.b, texture2D(tS, u - o).b, 0.9); }
        if (aoOn > 0.5) { float a = texture2D(tA, u).x; c *= mix(vec3(1.0), vec3(a) * mix(vec3(1.0), vec3(1.06, 0.98, 0.94), 1.0 - a), 0.85); }
        vec3 b = texture2D(tB, u).rgb; c += b * bloom; c *= exposure; c = aces(c * 1.15); c = pow(max(c, 0.0), vec3(1.0 / contrast)); c = mix(vec3(dot(c, vec3(0.2126, 0.7152, 0.0722))), c, sat * (1.0 - desat)); c = c * gain + lift * (1.0 - c);
        c *= 1.0 - vig * smoothstep(0.12, 0.62, r2 * 1.35); c = mix(c, flashCol, flash); c = mix(vec3(1.0) * dot(c, vec3(0.33)), c, 1.0);
        c = mix(12.92 * c, 1.055 * pow(max(c, 0.0), vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c)); c += (h1(gl_FragCoord.xy + fract(time) * 91.0) - 0.5) * 0.018; c *= 1.0 - fade; if (abs(v.y - 0.5) > 0.5 - bars) c *= 0.0; gl_FragColor = vec4(c, 1.0); }`,
      { tS: null, tB: null, tA: null, tD: null, tM: null, res: new THREE.Vector2(), ctr: new THREE.Vector2(), time: 0, exposure: 1, contrast: 1, sat: 1, vig: 0, bloom: 0, radial: 0, chroma: 0, flash: 0, desat: 0, dof: 0, focus: 7, fade: 0, bars: 0, aoOn: 0, near: 0.3, far: 900, lift: new THREE.Vector3(), gain: new THREE.Vector3(1, 1, 1), flashCol: new THREE.Color() });
    this.setQuality('high');
  }
  setQuality(q: Quality) { this.quality = q; this.preset = { ...PRESETS[q] }; this.dyn = 1; this.alloc(); }
  resize(w: number, h: number) { if (w === this.w && h === this.h) return; this.w = Math.max(2, w); this.h = Math.max(2, h); this.camera.aspect = this.w / this.h; this.camera.updateProjectionMatrix(); this.alloc(); }
  get size() { return { w: this.w, h: this.h }; }
  private alloc() {
    const p = this.preset, dpr = Math.min(globalThis.devicePixelRatio || 1, 2), W = Math.round(this.w * dpr), H = Math.round(this.h * dpr); this.gl.setPixelRatio(1); this.gl.setSize(W, H, false);
    // render at no more than about 1440p before the preset scale, then upscale in the grade pass
    const cap = Math.min(1, Math.sqrt((2560 * 1440) / (W * H))), s = cap * Math.min(p.scale, dpr > 1 ? 1 : p.scale) * this.dyn, w = Math.max(2, Math.round(W * s)), h = Math.max(2, Math.round(H * s));
    this.hdr?.dispose(); this.ao?.dispose(); this.ao2?.dispose(); this.refl?.dispose(); this.mips.forEach((m) => m.dispose());
    this.hdr = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, samples: p.msaa, depthTexture: new THREE.DepthTexture(w, h, THREE.UnsignedIntType) });
    const o = { type: THREE.HalfFloatType, depthBuffer: false } as const; this.ao = new THREE.WebGLRenderTarget(w >> 1, h >> 1, o); this.ao2 = new THREE.WebGLRenderTarget(w >> 1, h >> 1, o);
    const rs = Math.max(0.2, p.reflect * (this.dyn < 0.9 ? 0.7 : 1)); this.refl = new THREE.WebGLRenderTarget(Math.max(16, Math.round(w * rs)), Math.max(16, Math.round(h * rs)), { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter }); this.mips = [];
    for (let i = 0, a = w >> 1, b = h >> 1; i < p.bloom; i++, a >>= 1, b >>= 1) this.mips.push(new THREE.WebGLRenderTarget(Math.max(a, 2), Math.max(b, 2), o)); this.onAlloc?.();
  }
  onAlloc: (() => void) | null = null;
  private blit(m: THREE.ShaderMaterial, t: THREE.WebGLRenderTarget | null, clear = true) { this.quad.material = m; this.gl.autoClear = clear; this.gl.setRenderTarget(t); this.gl.render(this.qs, this.qc); this.gl.autoClear = true; }

  private reflect() {
    const c = this.camera, m = this.mirror; c.updateMatrixWorld(); m.copy(c, false); m.matrixAutoUpdate = false;
    // reflect the camera through y = 0, flipping handedness back with a mirrored up axis
    const p = new THREE.Vector3().setFromMatrixPosition(c.matrixWorld), f = new THREE.Vector3(0, 0, -1).applyQuaternion(c.quaternion), u = new THREE.Vector3(0, 1, 0).applyQuaternion(c.quaternion);
    p.y *= -1; f.y *= -1; u.y *= -1; m.position.copy(p); m.up.copy(u); m.matrixAutoUpdate = true; m.lookAt(p.clone().add(f)); m.updateMatrixWorld();
    // oblique near plane so nothing below the floor leaks in
    const pl = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0.0).applyMatrix4(m.matrixWorldInverse), cp = new THREE.Vector4(pl.normal.x, pl.normal.y, pl.normal.z, pl.constant), P = m.projectionMatrix.copy(c.projectionMatrix), e = P.elements;
    const q = new THREE.Vector4((Math.sign(cp.x) + e[8]) / e[0], (Math.sign(cp.y) + e[9]) / e[5], -1, (1 + e[10]) / e[14]); cp.multiplyScalar(2 / cp.dot(q)); e[2] = cp.x; e[6] = cp.y; e[10] = cp.z + 1; e[14] = cp.w; m.projectionMatrixInverse.copy(P).invert();
    this.reflMatrix.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1).multiply(c.projectionMatrix).multiply(m.matrixWorldInverse);
    const vis = this.noReflect.map((o) => o.visible); this.noReflect.forEach((o) => (o.visible = false)); this.reflectionHook?.(true); this.gl.setRenderTarget(this.refl); this.gl.clear(); this.gl.render(this.scene, m); this.noReflect.forEach((o, i) => (o.visible = vis[i])); this.reflectionHook?.(false);
  }
  get reflecting() { return this.preset.reflect > 0 && this.reflectOn; }

  render(dt: number) {
    const g = this.gl, p = this.preset, F = this.mFinal.uniforms, fx = this.fx, gr = this.grade; this.time += dt; g.info.reset(); this.scene.updateMatrixWorld();
    if (this.reflecting) { this.reflect(); g.shadowMap.autoUpdate = false; } g.setRenderTarget(this.hdr); g.render(this.scene, this.camera); g.shadowMap.autoUpdate = true;
    this.info = { calls: g.info.render.calls, tris: g.info.render.triangles, points: g.info.render.points };
    if (p.ao) { const A = this.mAO.uniforms; A.tD.value = this.hdr.depthTexture; A.iP.value.copy(this.camera.projectionMatrixInverse); A.px.value.set(1 / this.hdr.width, 1 / this.hdr.height); A.proj.value = this.camera.projectionMatrix.elements[0] * 0.5; this.blit(this.mAO, this.ao); const B = this.mBlur.uniforms; B.t.value = this.ao.texture; B.d.value.set(1 / this.ao.width, 0); this.blit(this.mBlur, this.ao2); B.t.value = this.ao2.texture; B.d.value.set(0, 1 / this.ao.height); this.blit(this.mBlur, this.ao); }
    let src: THREE.WebGLRenderTarget = this.hdr; this.mips.forEach((m, i) => { const D = this.mDown.uniforms; D.t.value = src.texture; D.px.value.set(1 / src.width, 1 / src.height); D.first.value = i ? 0 : 1; this.blit(this.mDown, m); src = m; });
    for (let i = this.mips.length - 1; i > 0; i--) { const U = this.mUp.uniforms, s = this.mips[i]; U.t.value = s.texture; U.px.value.set(1 / s.width, 1 / s.height); U.k.value = 0.85; this.blit(this.mUp, this.mips[i - 1], false); }
    F.tS.value = this.hdr.texture; F.tB.value = this.mips[0].texture; F.tA.value = this.ao.texture; F.tD.value = this.hdr.depthTexture; F.res.value.set(this.hdr.width, this.hdr.height); F.ctr.value.set(fx.cx, fx.cy); F.time.value = this.time; F.exposure.value = gr.exposure; F.contrast.value = gr.contrast; F.sat.value = gr.sat; F.lift.value.copy(gr.lift); F.gain.value.copy(gr.gain); F.vig.value = gr.vignette; F.bloom.value = gr.bloom * 0.32;
    F.radial.value = fx.radial; F.chroma.value = fx.chroma; F.flash.value = fx.flash; F.flashCol.value.copy(fx.flashCol); F.desat.value = fx.desat; F.dof.value = p.dof ? 0.35 + fx.dof : 0; F.focus.value = fx.focus; F.fade.value = fx.fade; F.bars.value = fx.bars; F.aoOn.value = p.ao ? 1 : 0; F.near.value = this.camera.near; F.far.value = this.camera.far;
    this.blit(this.mFinal, null);
  }
  /** Feed real frame times. Reflections shrink first, then internal resolution; both recover when there is headroom. */
  adapt(now: number) {
    const ms = clamp(now - this.lastT, 1, 100); this.lastT = now; if (ms > 90) return; this.frameMs = damp(this.frameMs, ms, 3, ms / 1000); if (!this.autoRes) return;
    if (this.frameMs > 19) { this.slowT += ms; this.fastT = 0; } else if (this.frameMs < 17.2) { this.fastT += ms; this.slowT = 0; } else this.slowT = this.fastT = 0;
    if (this.slowT > 1200 && this.dyn > 0.55) { this.dyn = Math.max(0.55, this.dyn - 0.11); this.slowT = 0; this.alloc(); } else if (this.fastT > 9000 && this.dyn < 1) { this.dyn = Math.min(1, this.dyn + 0.08); this.fastT = 0; this.alloc(); }
  }
}

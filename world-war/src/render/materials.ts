import * as THREE from 'three';
import { DetailKind, detailMap } from './detail';

/** Uniforms shared by all materials on one fighter, so palettes, hit flashes and rim colour change together. */
export interface FighterUniforms {
  uZoneA: { value: THREE.Color }; uZoneB: { value: THREE.Color }; uZoneC: { value: THREE.Color };
  uFlash: { value: THREE.Vector4 }; uRim: { value: THREE.Color }; uAura: { value: THREE.Vector4 }; uTime: { value: number };
  uSil: { value: number };
}
export function makeUniforms(): FighterUniforms {
  return {
    uZoneA: { value: new THREE.Color(0.03, 0.03, 0.04) }, uZoneB: { value: new THREE.Color(0.8, 0.8, 0.8) }, uZoneC: { value: new THREE.Color(0.5, 0.02, 0.03) },
    uFlash: { value: new THREE.Vector4(1, 1, 1, 0) }, uRim: { value: new THREE.Color(0.6, 0.75, 1.0) }, uAura: { value: new THREE.Vector4(1, 0.7, 0.2, 0) },
    uTime: { value: 0 }, uSil: { value: 0 },
  };
}

type Kind = 'body' | 'head' | 'hair' | 'opac' | 'trim';
export interface MatOpts {
  kind: Kind; detail?: DetailKind; detailScale?: number; detailAmt?: number; zone?: 'A' | 'B' | 'C';
  map?: THREE.Texture | null; normalMap?: THREE.Texture | null; orm?: THREE.Texture | null; zones?: THREE.Texture | null;
  color?: THREE.Color; roughness?: number; metalness?: number; glow?: number; card?: boolean;
}

const COMMON = /* glsl */ `
uniform vec3 uZoneA, uZoneB, uZoneC, uRim; uniform vec4 uFlash, uAura; uniform float uTime, uDetScale, uDetAmt, uGlow, uSil;
uniform sampler2D tDetail; uniform sampler2D tOrm; uniform sampler2D tZone;
float gFabric = 0.0; float gAO = 1.0; vec3 gAlbedo; vec3 gHairT;
`;

/** Physically based character shading: GGX base plus SSS wrap, fabric micro-normals and sheen, anisotropic hair, fresnel rim. */
export function fighterMaterial(u: FighterUniforms, o: MatOpts): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({
    map: o.map ?? null, normalMap: o.normalMap ?? null, color: o.color ?? new THREE.Color(1, 1, 1),
    roughness: o.roughness ?? 0.7, metalness: o.metalness ?? 0, vertexColors: true, envMapIntensity: 1,
  });
  const skinny = o.kind === 'head' || o.kind === 'body';
  if (o.kind === 'hair' && o.card) { m.alphaTest = 0.38; m.side = THREE.DoubleSide; m.alphaToCoverage = true; }
  if (o.kind === 'opac') { m.alphaTest = 0.3; m.side = THREE.DoubleSide; m.alphaToCoverage = true; }
  if (o.detail === 'fur') m.side = THREE.DoubleSide;
  const def: string[] = [];
  if (skinny) def.push('#define F_SKIN');
  if (o.orm) def.push('#define F_ORM');
  if (o.zones) def.push('#define F_ZONES');
  if (o.kind === 'hair' || o.kind === 'opac') def.push('#define F_HAIR');
  if (o.zone) def.push(`#define F_ZONE uZone${o.zone}`);
  if (o.detail === 'fur' || o.detail === 'wool' || o.detail === 'cotton') def.push('#define F_SHEEN');
  if (o.kind === 'trim') def.push('#define F_TRIM');
  const tDetail = detailMap(o.detail ?? 'wool');
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u, {
      tDetail: { value: tDetail }, tOrm: { value: o.orm ?? null }, tZone: { value: o.zones ?? null },
      uDetScale: { value: o.detailScale ?? 48 }, uDetAmt: { value: o.detailAmt ?? 0.6 }, uGlow: { value: o.glow ?? 0 },
    });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vUvD; varying vec3 vWPos;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvUvD = uv;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvWPos = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `${def.join('\n')}\n#include <common>\nvarying vec2 vUvD; varying vec3 vWPos;${COMMON}`)
      .replace('#include <color_fragment>', /* glsl */ `
        gAO = vColor.r;
        #ifdef F_ZONES
          vec3 zn = texture2D(tZone, vUvD).rgb; float lm = diffuseColor.r * 0.3 + diffuseColor.g * 0.59 + diffuseColor.b * 0.11;
          // stored as sRGB mid-grey detail, so 0.214 linear is neutral
          float dt = lm / 0.214;
          diffuseColor.rgb = mix(diffuseColor.rgb, uZoneA * dt, zn.r); diffuseColor.rgb = mix(diffuseColor.rgb, uZoneB * dt, zn.g); diffuseColor.rgb = mix(diffuseColor.rgb, uZoneC * dt, zn.b);
        #endif
        #ifdef F_ZONE
          diffuseColor.rgb = F_ZONE;
        #endif
        #ifdef F_ORM
          vec3 orm = texture2D(tOrm, vUvD).rgb; gFabric = orm.r;
        #endif
        #ifdef F_TRIM
          gFabric = 1.0; float cav = texture2D(tDetail, vUvD * uDetScale).a;
          diffuseColor.rgb *= mix(0.72, 1.12, cav); diffuseColor.rgb *= 0.86 + 0.28 * texture2D(tDetail, vUvD * uDetScale * 0.13).a;
        #endif`)
      .replace('#include <roughnessmap_fragment>', /* glsl */ `float roughnessFactor = roughness;
        #ifdef F_ORM
          roughnessFactor = orm.g;
        #endif
        #ifdef F_TRIM
          roughnessFactor = clamp(roughnessFactor * mix(1.25, 0.85, cav), 0.05, 1.0);
        #endif`)
      .replace('#include <metalnessmap_fragment>', /* glsl */ `float metalnessFactor = metalness;
        #ifdef F_ORM
          metalnessFactor = orm.b;
        #endif`)
      .replace('#include <normal_fragment_maps>', /* glsl */ `
        vec3 dN = texture2D(tDetail, vUvD * uDetScale).xyz * 2.0 - 1.0;
        float dA = uDetAmt * gFabric;
        #ifdef USE_NORMALMAP_TANGENTSPACE
          vec3 mapN = texture2D(normalMap, vNormalMapUv).xyz * 2.0 - 1.0; mapN.xy *= normalScale; mapN.xy += dN.xy * dA;
          normal = normalize(tbn * mapN);
        #else
        {
          vec3 q0 = dFdx(-vViewPosition), q1 = dFdy(-vViewPosition); vec2 s0 = dFdx(vUvD), s1 = dFdy(vUvD);
          vec3 N0 = normal, q1p = cross(q1, N0), q0p = cross(N0, q0);
          vec3 T = q1p * s0.x + q0p * s1.x, B = q1p * s0.y + q0p * s1.y; float dt2 = max(dot(T, T), dot(B, B)); float sc = dt2 == 0.0 ? 0.0 : inversesqrt(dt2);
          #ifdef F_HAIR
            gHairT = normalize(B * sc + 1e-5); normal *= faceDirection;
          #else
            normal = normalize(T * sc * dN.x * dA + B * sc * dN.y * dA + N0);
          #endif
        }
        #endif`)
      .replace('#include <lights_fragment_end>', /* glsl */ `#include <lights_fragment_end>
        gAlbedo = diffuseColor.rgb; vec3 Vv = normalize(vViewPosition); float ndv = saturate(dot(normal, Vv)); float fr = pow(1.0 - ndv, 4.0);
        #if NUM_DIR_LIGHTS > 0
        for (int i = 0; i < NUM_DIR_LIGHTS; i++) {
          vec3 Ld = directionalLights[i].direction, Lc = directionalLights[i].color; float ndl = dot(normal, Ld);
          #ifdef F_SKIN
            // cheap diffusion: warm light bleeds past the terminator, strongest where the surface is thin
            float band = smoothstep(-0.55, 0.08, ndl) * (1.0 - smoothstep(0.02, 0.55, ndl));
            reflectedLight.directDiffuse += gAlbedo * Lc * vec3(0.42, 0.13, 0.07) * band * 0.14 * (1.0 - gFabric) * mix(0.5, 1.0, gAO);
          #endif
          #if defined(F_SKIN) || defined(F_SHEEN)
            reflectedLight.directSpecular += Lc * (gAlbedo * 0.55 + 0.035) * fr * saturate(ndl * 0.7 + 0.45) * 0.55 * gFabric;
          #endif
          #ifdef F_HAIR
            vec3 Hh = normalize(Ld + Vv); float jt = (diffuseColor.g - 0.3) * 0.12;
            float t1 = dot(normalize(gHairT + normal * (0.08 + jt)), Hh), t2 = dot(normalize(gHairT - normal * (0.18 - jt)), Hh);
            float s1h = pow(max(1.0 - t1 * t1, 0.0), 60.0), s2h = pow(max(1.0 - t2 * t2, 0.0), 14.0), wr = saturate(ndl * 0.6 + 0.4);
            reflectedLight.directSpecular += Lc * wr * (s1h * 0.10 + s2h * 0.30 * gAlbedo);
          #endif
        }
        #endif`)
      .replace('#include <aomap_fragment>', /* glsl */ `
        float aoI = mix(1.0, gAO, 0.95); reflectedLight.indirectDiffuse *= aoI; reflectedLight.indirectSpecular *= mix(aoI * aoI, 1.0, 0.15); reflectedLight.directDiffuse *= mix(1.0, gAO, 0.45); reflectedLight.directSpecular *= mix(1.0, gAO, 0.55);`)
      .replace('#include <opaque_fragment>', /* glsl */ `
        vec3 wn = inverseTransformDirection(normal, viewMatrix);
        float rimM = pow(1.0 - ndv, 3.2) * smoothstep(-0.35, 0.75, wn.y * 0.55 + abs(wn.x) * 0.75) * mix(0.35, 1.0, gAO);
        outgoingLight += uRim * rimM * (0.25 + gAlbedo * 1.4);
        outgoingLight += gAlbedo * uGlow;
        float au = pow(1.0 - ndv, 1.6) * (0.6 + 0.4 * sin(uTime * 18.0 + vWPos.y * 14.0)); outgoingLight += uAura.rgb * uAura.a * au * 0.7;
        outgoingLight = mix(outgoingLight, uFlash.rgb, uFlash.a * (0.35 + 0.65 * (1.0 - ndv)));
        outgoingLight = mix(outgoingLight, uRim * rimM * 1.6 + vec3(0.004), uSil);
        #include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => def.join('|') + (o.normalMap ? 'n' : '') + (o.map ? 'm' : '');
  return m;
}

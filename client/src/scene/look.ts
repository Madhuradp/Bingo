import * as THREE from 'three';
import { GLOW } from './kit.ts';

/** How much is done to the picture after it is drawn. 2: everything. 1: glow and colour only, for phones. 0: nothing. */
export type Finish = 0 | 1 | 2;
/** The mood of a place, like the grading of a film. */
export interface Grade {
  /** What dark and bright parts lean towards. Mid grey means no change. */
  shadows?: string; lights?: string;
  /** 1 is as painted. */
  colour?: number;
  /** 0 to 1. */
  contrast?: number; vignette?: number;
  /** How strongly bright things shine into their surroundings. */
  bloom?: number;
  /** How soft the distance gets. */
  blur?: number;
}
/** What is sharp: everything between these two distances from the camera. `range` beyond them it is fully soft. */
export interface Focus { from: number; to: number; range: number; amount: number }

const VERT = 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';
const COC = `
  uniform sampler2D tDepth; uniform vec2 lens; uniform vec4 focus;
  // 0: sharp. Above 0: behind what matters. Below 0: in front of it.
  float coc(vec2 uv) {
    float z = texture2D(tDepth, uv).x * 2.0 - 1.0, d = 2.0 * lens.x * lens.y / (lens.y + lens.x - z * (lens.y - lens.x));
    return clamp((d - focus.y) / focus.z, 0.0, 1.0) * focus.w - clamp((focus.x - d) / (focus.z * 0.35), 0.0, 1.0) * focus.w;
  }`;
const pass = (fragmentShader: string, uniforms: Record<string, THREE.IUniform>, more: THREE.ShaderMaterialParameters = {}) =>
  new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: `varying vec2 vUv;\n${fragmentShader}`, uniforms, depthTest: false, depthWrite: false, toneMapped: false, ...more });
const tint = (hex: string) => { const c = new THREE.Color(hex), l = c.r * 0.2126 + c.g * 0.7152 + c.b * 0.0722; return new THREE.Vector3(c.r / l, c.g / l, c.b / l); };

/**
 * Draws the place with light that may be brighter than white, then finishes the picture like a photo:
 * the distance goes soft, lamps and fire shine into the air, and the colours get the mood of the place.
 */
export class Look {
  private scene: THREE.WebGLRenderTarget | null = null;
  private half: THREE.WebGLRenderTarget[] = [];
  private chain: THREE.WebGLRenderTarget[] = [];
  private size = new THREE.Vector2(); private deep = false;
  private quad = new THREE.Mesh(new THREE.BufferGeometry()
    .setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3))
    .setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 2, 0, 0, 2], 2)));
  private eye = new THREE.Camera();
  /** Some old devices can't hold light brighter than white. */
  readonly able: boolean;

  constructor(private renderer: THREE.WebGLRenderer) {
    this.able = renderer.extensions.has('EXT_color_buffer_float') || renderer.extensions.has('EXT_color_buffer_half_float');
    this.quad.frustumCulled = false;
  }

  private near = { lens: { value: new THREE.Vector2() }, focus: { value: new THREE.Vector4() }, tDepth: { value: null as THREE.Texture | null } };
  /** Half size, with how soft each spot has to be. */
  private shrink = pass(`uniform sampler2D map; uniform vec2 px; ${COC}
    void main() {
      vec3 sum = vec3(0.0); float w = 0.0;
      for (int i = 0; i < 4; i++) { vec3 c = min(texture2D(map, vUv + (vec2(i % 2, i / 2) - 0.5) * px).rgb, vec3(12.0)); float k = 1.0 / (1.0 + max(c.r, max(c.g, c.b))); sum += c * k; w += k; }
      gl_FragColor = vec4(sum / w, coc(vUv));
    }`, { map: { value: null }, px: { value: new THREE.Vector2() }, ...this.near });
  /** A round lens: lights far away turn into little discs. */
  private bokeh = pass(`uniform sampler2D map; uniform vec2 px; uniform float radius;
    void main() {
      vec4 c = texture2D(map, vUv); float mine = abs(c.a) * radius, front = 0.0, total = 1.0; vec3 sum = c.rgb;
      for (int i = 0; i < 30; i++) {
        float r = sqrt((float(i) + 0.5) / 30.0) * radius, a = float(i) * 2.39996;
        vec4 s = texture2D(map, vUv + vec2(cos(a), sin(a)) * r * px);
        // what is in front spreads over everything, what is behind never creeps over something sharp
        float reach = s.a < 0.0 ? -s.a * radius : min(s.a * radius, mine), w = smoothstep(r - 1.0, r + 0.6, reach);
        float shiny = 1.0 + min(3.0, max(s.r, max(s.g, s.b)));
        sum += s.rgb * w * shiny; total += w * shiny; front += s.a < 0.0 ? w : 0.0;
      }
      gl_FragColor = vec4(sum / total, clamp(front / 11.0, 0.0, 1.0));
    }`, { map: { value: null }, px: { value: new THREE.Vector2() }, radius: { value: 5 } });
  /** Only what is brighter than paper. */
  private bright = pass(`uniform sampler2D map; uniform vec2 px; uniform float exposure;
    void main() {
      vec3 sum = vec3(0.0); float w = 0.0;
      for (int i = 0; i < 4; i++) { vec3 c = min(texture2D(map, vUv + (vec2(i % 2, i / 2) * 2.0 - 1.0) * px).rgb * exposure, vec3(9.0)); float l = max(c.r, max(c.g, c.b)), k = 1.0 / (1.0 + l); sum += c * smoothstep(1.2, 2.1, l) * k; w += k; }
      gl_FragColor = vec4(sum / w, 1.0);
    }`, { map: { value: null }, px: { value: new THREE.Vector2() }, exposure: { value: 1 } });
  private down = pass(`uniform sampler2D map; uniform vec2 px;
    void main() {
      vec3 s = texture2D(map, vUv).rgb * 4.0;
      for (int i = 0; i < 4; i++) s += texture2D(map, vUv + (vec2(i % 2, i / 2) * 2.0 - 1.0) * px).rgb;
      gl_FragColor = vec4(s / 8.0, 1.0);
    }`, { map: { value: null }, px: { value: new THREE.Vector2() } });
  private up = pass(`uniform sampler2D map; uniform vec2 px;
    void main() {
      vec3 s = vec3(0.0);
      for (int i = 0; i < 4; i++) { vec2 d = vec2(i % 2, i / 2) * 2.0 - 1.0; s += texture2D(map, vUv + d * px).rgb * 2.0 + texture2D(map, vUv + vec2(d.x + d.y, d.y - d.x) * px).rgb; }
      gl_FragColor = vec4(s / 12.0, 1.0);
    }`, { map: { value: null }, px: { value: new THREE.Vector2() } }, { blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendEquation: THREE.AddEquation });
  private finish = pass(`uniform sampler2D map, soft, shine; uniform float exposure, bloom, colour, contrast, vignette; uniform vec3 shadows, lights; uniform vec2 shape;
    #ifdef DEEP
      ${COC}
    #endif
    vec3 neutral(vec3 c) { // the same as three's own, so places keep the colours they were painted in
      float x = min(c.r, min(c.g, c.b)), o = x < 0.08 ? x - 6.25 * x * x : 0.04; c -= o;
      float peak = max(c.r, max(c.g, c.b)); if (peak < 0.76) return c;
      float n = 1.0 - 0.0576 / (peak + 0.24 - 0.76); c *= n / peak;
      return mix(c, vec3(n), 1.0 - 1.0 / (0.15 * (peak - n) + 1.0));
    }
    void main() {
      vec3 c = texture2D(map, vUv).rgb;
      #ifdef DEEP
        vec4 b = texture2D(soft, vUv); c = mix(c, b.rgb, max(smoothstep(0.04, 0.3, coc(vUv)), b.a));
      #endif
      c = neutral(c * exposure + texture2D(shine, vUv).rgb * bloom);
      float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
      c = max(mix(vec3(l), c, colour), 0.0) * mix(shadows, lights, smoothstep(0.0, 0.55, l));
      vec3 q = sqrt(clamp(c, 0.0, 1.0)); q = mix(q, q * q * (3.0 - 2.0 * q), contrast); c = q * q;
      vec2 v = (vUv - 0.5) * shape; c *= 1.0 - vignette * smoothstep(0.22, 1.0, dot(v, v) * 1.7);
      c = mix(c * 12.92, 1.055 * pow(c, vec3(0.41667)) - 0.055, step(0.0031308, c));
      // a grain of noise, so evening skies don't show bands
      gl_FragColor = vec4(c + (fract(52.9829 * fract(dot(gl_FragCoord.xy, vec2(0.06711, 0.00584)))) - 0.5) / 255.0, 1.0);
    }`, { map: { value: null }, soft: { value: null }, shine: { value: null }, exposure: { value: 1 }, bloom: { value: 1 }, colour: { value: 1 }, contrast: { value: 0 }, vignette: { value: 0 }, shadows: { value: new THREE.Vector3(1, 1, 1) }, lights: { value: new THREE.Vector3(1, 1, 1) }, shape: { value: new THREE.Vector2(1, 1) }, ...this.near });

  /** Where the place itself is drawn to. Shaders have to be made ready for this, or for the screen when there is none. */
  target(finish: Finish) { if (!finish || !this.able) return null; const s = this.renderer.getDrawingBufferSize(new THREE.Vector2()); this.fit(s.x, s.y, finish > 1); return this.scene; }

  private fit(w: number, h: number, deep: boolean) {
    if (this.scene && this.size.x === w && this.size.y === h && this.deep === deep) return;
    this.free(); this.size.set(w, h); this.deep = deep;
    const make = (k: number) => new THREE.WebGLRenderTarget(Math.max(1, Math.round(w / k)), Math.max(1, Math.round(h / k)), { type: THREE.HalfFloatType, depthBuffer: false });
    this.scene = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, samples: 4, depthTexture: deep ? new THREE.DepthTexture(w, h) : null });
    if (deep) this.half = [make(2), make(2)];
    for (let k = 4; this.chain.length < 5 && Math.min(w, h) / k > 6; k *= 2) this.chain.push(make(k));
  }

  private run(material: THREE.ShaderMaterial, from: THREE.WebGLRenderTarget | null, to: THREE.WebGLRenderTarget | null) {
    if (from) { material.uniforms.map.value = from.texture; material.uniforms.px?.value.set(1 / from.width, 1 / from.height); }
    this.quad.material = material; this.renderer.setRenderTarget(to); this.renderer.render(this.quad, this.eye);
  }

  render(scene: THREE.Scene, camera: THREE.PerspectiveCamera, finish: Finish, exposure: number, grade: Grade, focus: Focus | null) {
    const { renderer } = this;
    if (!finish || !this.able) { GLOW.value = 0; renderer.toneMappingExposure = exposure; renderer.setRenderTarget(null); renderer.render(scene, camera); return; }
    const out = this.target(finish)!, deep = finish > 1;
    GLOW.value = 1;
    renderer.setRenderTarget(out); renderer.render(scene, camera);
    const clear = renderer.autoClear; renderer.autoClear = false;
    const blur = deep && focus ? focus.amount * (grade.blur ?? 1) : 0;
    if (deep) {
      this.near.tDepth.value = out.depthTexture; this.near.lens.value.set(camera.near, camera.far);
      if (focus) this.near.focus.value.set(focus.from, focus.to, focus.range, blur); else this.near.focus.value.set(0, 1e6, 1, 0);
      if (blur > 0.02) { this.run(this.shrink, out, this.half[0]); this.bokeh.uniforms.radius.value = Math.max(2, this.size.y * 0.0046); this.run(this.bokeh, this.half[0], this.half[1]); }
    }
    this.bright.uniforms.exposure.value = exposure;
    this.run(this.bright, out, this.chain[0]);
    for (let i = 1; i < this.chain.length; i++) this.run(this.down, this.chain[i - 1], this.chain[i]);
    for (let i = this.chain.length - 1; i > 0; i--) this.run(this.up, this.chain[i], this.chain[i - 1]);
    const f = this.finish, u = f.uniforms, on = blur > 0.02;
    if (!!f.defines?.DEEP !== on) { f.defines = on ? { DEEP: 1 } : {}; f.needsUpdate = true; }
    u.soft.value = on ? this.half[1].texture : null; u.shine.value = this.chain[0].texture; u.exposure.value = exposure;
    u.bloom.value = (grade.bloom ?? 1) * 0.26; u.colour.value = grade.colour ?? 1.06; u.contrast.value = grade.contrast ?? 0.1; u.vignette.value = grade.vignette ?? 0.15;
    u.shadows.value = tint(grade.shadows ?? '#808080'); u.lights.value = tint(grade.lights ?? '#808080');
    const a = this.size.x / this.size.y; u.shape.value.set(a > 1 ? 1.15 : 0.95, a > 1 ? 0.95 : 1.1);
    this.run(f, out, null);
    renderer.autoClear = clear;
  }
  private free() { this.scene?.depthTexture?.dispose(); this.scene?.dispose(); [...this.half, ...this.chain].forEach((t) => t.dispose()); this.scene = null; this.half = []; this.chain = []; }
  dispose() { this.free(); this.quad.geometry.dispose(); for (const m of [this.shrink, this.bokeh, this.bright, this.down, this.up, this.finish]) m.dispose(); }
}

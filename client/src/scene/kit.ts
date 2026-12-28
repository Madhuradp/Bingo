import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { Shade } from './bake.ts';

type V3 = [number, number, number];
/** What a thing is made of. It decides the fine surface pattern and how it shines. */
export type Stuff = 'plain' | 'wood' | 'cloth' | 'metal' | 'glaze' | 'fur';
export interface Place { p?: V3; r?: V3; s?: V3 | number; vary?: number; of?: Stuff }
const STUFF = { plain: 0, wood: 1, cloth: 4, metal: 5, glaze: 6, fur: 7 };
const isBrown = (c: THREE.Color) => { const h = c.getHSL({ h: 0, s: 0, l: 0 }, THREE.SRGBColorSpace); return h.h > 0.035 && h.h < 0.105 && h.s > 0.2 && h.s < 0.75 && h.l > 0.1 && h.l < 0.68; };
const isGold = (c: THREE.Color) => { const h = c.getHSL({ h: 0, s: 0, l: 0 }, THREE.SRGBColorSpace); return h.h > 0.09 && h.h < 0.14 && h.s > 0.45 && h.l > 0.38 && h.l < 0.64; };

/** A box with soft corners. Its corners are shared between triangles, which three's own version doesn't do. */
export function roundedBox(w: number, h: number, d: number, segments: number, radius: number) {
  const n = segments * 2 + 1, g = new THREE.BoxGeometry(1, 1, 1, n, n, n), p = g.attributes.position.array, m = g.attributes.normal.array;
  const box = [w / 2 - radius, h / 2 - radius, d / 2 - radius], half = 0.5 / n;
  for (let i = 0; i < p.length; i += 3) {
    const x = Math.sign(p[i]), y = Math.sign(p[i + 1]), z = Math.sign(p[i + 2]);
    let a = p[i] - x * half, b = p[i + 1] - y * half, c = p[i + 2] - z * half;
    const l = Math.hypot(a, b, c) || 1; a /= l; b /= l; c /= l;
    p[i] = box[0] * x + a * radius; p[i + 1] = box[1] * y + b * radius; p[i + 2] = box[2] * z + c * radius;
    m[i] = a; m[i + 1] = b; m[i + 2] = c;
  }
  return g;
}

/** Repeatable randomness, so a room looks the same for everyone. */
export function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Collects many small coloured shapes and joins them into one mesh, so a room
 * full of things still costs the phone only a few draw calls.
 */
export class Kit {
  private solid: THREE.BufferGeometry[] = [];
  private glowing: THREE.BufferGeometry[] = [];
  readonly random: () => number;
  private frames: THREE.Matrix4[] = [new THREE.Matrix4()];
  /** Put what follows on this side of the room, whatever its position suggests. */
  side: Side | null = null;
  /** `grounded`: part of a room, so it gets baked shading and is split up by side. */
  constructor(readonly group: THREE.Object3D, seed = 7, private grounded = true, private of: Stuff | null = null) { this.random = rng(seed); }

  /** Everything added inside `fn` is placed relative to this spot. */
  at(place: Place, fn: () => void) {
    this.frames.push(this.frames.at(-1)!.clone().multiply(matrix(place)));
    fn();
    this.frames.pop();
  }

  add(geometry: THREE.BufferGeometry, color: THREE.ColorRepresentation, place: Place = {}, glow = false) {
    // measured before it is moved into place
    geometry.computeBoundingBox();
    const whole = geometry.boundingBox!.clone();
    const g = new THREE.BufferGeometry(), { position, normal } = geometry.attributes;
    g.setAttribute('position', (position as THREE.BufferAttribute).clone()); g.setAttribute('normal', (normal as THREE.BufferAttribute).clone());
    // Neighbouring triangles share their corners: about a quarter of the points to work out, send and draw.
    g.setIndex(geometry.index ?? Array.from({ length: position.count }, (_, i) => i));
    g.applyMatrix4(matrix(place)).applyMatrix4(this.frames.at(-1)!);
    const c = new THREE.Color(color);
    const of = place.of ?? this.of ?? 'plain';
    let kind = STUFF[of];
    if (of === 'wood') { // the grain runs along the longest side
      const size = whole.getSize(new THREE.Vector3()), axis = size.x >= size.y && size.x >= size.z ? 0 : size.y >= size.z ? 1 : 2;
      const d = new THREE.Vector3().setComponent(axis, 1).transformDirection(matrix(place)).transformDirection(this.frames.at(-1)!);
      kind = Math.abs(d.x) > Math.abs(d.y) && Math.abs(d.x) > Math.abs(d.z) ? 1 : Math.abs(d.y) > Math.abs(d.z) ? 2 : 3;
    }
    if (place.vary) c.offsetHSL((this.random() - 0.5) * place.vary * 0.15, 0, (this.random() - 0.5) * place.vary);
    const n = g.attributes.position.count, colors = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      colors[i * 3] = c.r; colors[i * 3 + 1] = c.g; colors[i * 3 + 2] = c.b;
    }
    g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    if (!glow) g.setAttribute('stuff', new THREE.BufferAttribute(new Float32Array(n).fill(kind), 1));
    if (this.side) g.userData.side = this.side;
    (glow ? this.glowing : this.solid).push(g);
  }

  /** Unless told otherwise: brown things are wood, golden ones brass, thick rounded ones cushions. */
  private guess(color: THREE.ColorRepresentation, place: Place | undefined, other: Stuff = 'plain', gold = true): Place {
    if (place?.of || this.of) return place ?? {};
    const c = new THREE.Color(color);
    return { ...place, of: gold && isGold(c) ? 'metal' : isBrown(c) ? 'wood' : other };
  }
  box(w: number, h: number, d: number, color: THREE.ColorRepresentation, place?: Place) { this.add(new THREE.BoxGeometry(w, h, d), color, this.guess(color, place, 'plain', false)); }
  soft(w: number, h: number, d: number, radius: number, color: THREE.ColorRepresentation, place?: Place) {
    this.add(roundedBox(w, h, d, Math.max(w, h, d) < 0.3 ? 1 : 2, Math.min(radius, w / 2.01, h / 2.01, d / 2.01)), color, radius >= 0.06 && Math.max(w, h, d) > 0.3 ? { of: 'cloth', ...place } : this.guess(color, place, 'plain', false));
  }
  cyl(top: number, bottom: number, h: number, color: THREE.ColorRepresentation, place?: Place, sides = 20) {
    this.add(new THREE.CylinderGeometry(top, bottom, h, sides), color, this.guess(color, place));
  }
  ball(r: number, color: THREE.ColorRepresentation, place?: Place, detail = 14) { this.add(new THREE.SphereGeometry(r, detail, Math.ceil(detail * 0.7)), color, place); }
  ring(r: number, tube: number, color: THREE.ColorRepresentation, place?: Place, arc = Math.PI * 2) { this.add(new THREE.TorusGeometry(r, tube, 8, 28, arc), color, this.guess(color, place)); }
  /** Turned shapes: pots, lamps, vases. Points are [radius, height]. */
  turned(points: [number, number][], color: THREE.ColorRepresentation, place?: Place, sides = 22) {
    this.add(new THREE.LatheGeometry(points.map(([x, y]) => new THREE.Vector2(x, y)), sides), color, isGold(new THREE.Color(color)) ? { of: 'metal', ...place } : { of: 'glaze', ...place });
  }
  pill(r: number, length: number, color: THREE.ColorRepresentation, place?: Place) { this.add(new THREE.CapsuleGeometry(r, length, 5, 12), color, { of: 'cloth', ...place }); }
  glow(geometry: THREE.BufferGeometry, color: THREE.ColorRepresentation, place?: Place) { this.add(geometry, color, place, true); }
  bulb(r: number, color: THREE.ColorRepresentation, p: V3) { this.glow(new THREE.SphereGeometry(r, 8, 6), color, { p }); }
  /** A rope or wire that sags between points. */
  line(points: V3[], r: number, color: THREE.ColorRepresentation, segments = 24) {
    this.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p))), segments, r, 5), color);
  }

  /** A limb that gets thinner: trunks, branches, driftwood. */
  limb(points: V3[], from: number, to: number, color: THREE.ColorRepresentation, sides = 9, of: Stuff = 'wood') {
    const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p))), n = points.length * 5, g = new THREE.TubeGeometry(curve, n, 1, sides), pos = g.attributes.position, c = new THREE.Vector3(), v = new THREE.Vector3();
    for (let i = 0; i <= n; i++) {
      curve.getPointAt(i / n, c);
      const r = from + (to - from) * (i / n);
      for (let j = 0; j <= sides; j++) { const at = i * (sides + 1) + j; v.fromBufferAttribute(pos, at).sub(c).multiplyScalar(r * (1 + Math.sin((j % sides) * 2.3 + i * 0.4) * 0.09)).add(c); pos.setXYZ(at, v.x, v.y, v.z); }
    }
    this.add(g, color, { vary: 0.03, of });
  }

  leaf(length: number, width: number, color: THREE.ColorRepresentation, place?: Place) {
    const g = new THREE.SphereGeometry(1, 8, 5);
    g.scale(width / 2, 0.012, length / 2).translate(0, 0, length / 2);
    const pos = g.attributes.position;
    for (let i = 0; i < pos.count; i++) { const z = pos.getZ(i) / length; pos.setY(i, pos.getY(i) - z * z * length * 0.38); }
    g.computeVertexNormals();
    this.add(g, color, place);
  }
  plant(p: V3, size: number, pot: THREE.ColorRepresentation, green: THREE.ColorRepresentation, leaves = 14, upright = 0.7) {
    this.at({ p, s: size }, () => {
      this.turned([[0, 0], [0.17, 0], [0.23, 0.3], [0.25, 0.31], [0.25, 0.36], [0.2, 0.36], [0.19, 0.3], [0, 0.3]], pot);
      for (let i = 0; i < leaves; i++) {
        const a = i * 2.4, up = upright * (1 - (i / leaves) * 0.75);
        this.leaf(0.55 + this.random() * 0.3, 0.17, green, { p: [Math.sin(a) * 0.05, 0.32, Math.cos(a) * 0.05], r: [-up * 1.35, a, 0], vary: 0.12 });
      }
    });
  }
  books(p: V3, width: number, r: V3 = [0, 0, 0], palette = ['#8c3b32', '#2f5a56', '#c99242', '#344b73', '#6d4a6b', '#d9c7a3']) {
    this.at({ p, r }, () => {
      for (let x = 0; x < width;) {
        const w = 0.035 + this.random() * 0.045, h = 0.24 + this.random() * 0.12;
        if (this.random() < 0.08) { x += 0.08; continue; }
        this.box(w * 0.92, h, 0.2, palette[Math.floor(this.random() * palette.length)], { p: [x + w / 2, h / 2, 0], r: [0, 0, this.random() < 0.1 ? 0.12 : 0], vary: 0.06 });
        x += w;
      }
    });
  }

  /** Turn what was collected into meshes. */
  finish() {
    if (this.grounded && this.solid.length) {
      const shade = new Shade();
      this.solid.forEach((g) => shade.add(g));
      this.solid.forEach((g) => shade.apply(g));
      this.group.add(shade.sheet());
    }
    const join = (list: THREE.BufferGeometry[], make: () => THREE.Material, lit: boolean) => {
      const bySide = new Map<Side, THREE.BufferGeometry[]>();
      for (const g of list) {
        g.computeBoundingBox();
        const side = this.grounded ? (g.userData.side as Side) ?? sideOf(g.boundingBox!) : 'mid';
        bySide.set(side, [...(bySide.get(side) ?? []), g]);
      }
      for (const [side, part] of bySide) {
        const mesh = new THREE.Mesh(mergeGeometries(part)!, make());
        mesh.castShadow = mesh.receiveShadow = lit;
        mesh.userData.side = side;
        if (side.startsWith('post')) { mesh.geometry.computeBoundingBox(); mesh.userData.box = mesh.geometry.boundingBox; mesh.userData.centre = mesh.geometry.boundingBox!.getCenter(new THREE.Vector3()); }
        this.group.add(mesh);
      }
      list.forEach((g) => g.dispose());
    };
    join(this.solid, () => textured(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.86, metalness: 0 }), this.grounded ? 1 : 0.5, true), true);
    join(this.glowing, () => new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }), false);
    this.solid = []; this.glowing = [];
  }
}

/**
 * Which side of the room something stands on. Sides between you and the table are hidden, like a doll's house.
 * `post-…`: a thing that stands or hangs by itself near the table, hidden for whoever has it on their side of the table,
 * or right beside their view. `post-top…`: also hidden from high up.
 */
export type Side = 'mid' | 'n' | 'e' | 's' | 'w' | 'top' | 'over' | 'far' | `post-${string}`;
export const REACH = { n: 4.6, e: 6.2, s: 6.2, w: 6.2 };
export function sideOf(b: THREE.Box3): Side {
  const x = (b.min.x + b.max.x) / 2, y = (b.min.y + b.max.y) / 2, z = (b.min.z + b.max.z) / 2;
  if (b.max.y < 0.12) return 'mid';
  if (Math.hypot(x, z) > 9) return 'far';
  const out: [Side, number][] = [['n', -z - REACH.n], ['s', z - REACH.s], ['w', -x - REACH.w], ['e', x - REACH.e]];
  const [side, by] = out.sort((p, q) => q[1] - p[1])[0];
  if (y > 3.75 && by < -0.75) return 'top';
  return by > -1.7 ? side : 'mid';
}

let grain: THREE.DataTexture | null = null;
/** Fine unevenness of colour and surface, so cloth, wood and clay don't look like plastic. */
export function textured<T extends THREE.MeshStandardMaterial>(m: T, amount = 1, mixed = false): T {
  if (!grain) {
    const N = 128, r = rng(5), layers = [8, 16, 32, 128].map((n) => Array.from({ length: n * n * 3 }, r)), d = new Uint8Array(N * N * 4);
    const pick = (l: number[], n: number, u: number, v: number, c: number) => { const x = u * n, y = v * n, i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j, a = (p: number, q: number) => l[(((q % n) * n + (p % n)) * 3) + c]; return (a(i, j) * (1 - f) + a(i + 1, j) * f) * (1 - g) + (a(i, j + 1) * (1 - f) + a(i + 1, j + 1) * f) * g; };
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) for (let c = 0; c < 3; c++) d[(j * N + i) * 4 + c] = 255 * [0.3, 0.27, 0.23, 0.2].reduce((s, w, k) => s + w * pick(layers[k], [8, 16, 32, 128][k], i / N, j / N, c), 0);
    grain = new THREE.DataTexture(d, N, N); grain.wrapS = grain.wrapT = THREE.RepeatWrapping; grain.magFilter = THREE.LinearFilter; grain.minFilter = THREE.LinearMipmapLinearFilter; grain.generateMipmaps = true; grain.needsUpdate = true;
  }
  const A = amount.toFixed(2);
  m.onBeforeCompile = (s) => {
    s.uniforms.grain = { value: grain };
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nvarying vec3 vSpot;${mixed ? ' attribute float stuff; varying float vStuff;' : ''}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\nvSpot = position;${mixed ? ' vStuff = stuff;' : ''}`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vSpot; uniform sampler2D grain; vec3 grainHere; float shine = 0.0; float brass = 0.0; float fuzz = 0.0;${mixed ? ' varying float vStuff;' : ' const float vStuff = 0.0;'}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        vec3 gn = abs(cross(dFdx(vSpot), dFdy(vSpot)));
        vec2 gp = gn.y > max(gn.x, gn.z) ? vSpot.xz : gn.x > gn.z ? vSpot.zy : vSpot.xy;
        grainHere = texture2D(grain, gp * 0.41).rgb * 0.4 + texture2D(grain, gp * 3.1).rgb * 0.6 - 0.5;
        float stuff = floor(vStuff + 0.5), tone = grainHere.r * 0.5 * ${A};
        if (stuff > 0.5 && stuff < 3.5) { // wood: long streaks
          vec3 w = stuff < 1.5 ? vSpot : stuff < 2.5 ? vSpot.yxz : vSpot.zxy;
          float across = w.y + w.z * 1.31;
          float broad = texture2D(grain, vec2(w.x * 0.09, across * 0.83)).r - 0.5, fine = texture2D(grain, vec2(w.x * 0.35, across * 4.7)).g - 0.5;
          float line = smoothstep(0.1, 0.0, abs(fract(broad * 7.0 + across * 2.0) - 0.5)) * 0.16;
          tone = broad * 0.75 + fine * 0.62 - line; grainHere = vec3(fine, broad, -fine) * 0.55; shine = 0.24;
        } else if (stuff > 3.5 && stuff < 4.5) { // cloth: a weave, faded out before it can shimmer
          vec2 t = gp * 210.0; float far = clamp(1.6 - max(fwidth(t.x), fwidth(t.y)) * 0.8, 0.0, 1.0);
          float weave = sin(t.x) * sin(t.y); tone = tone * 0.7 + weave * 0.13 * far; grainHere = grainHere * 0.6 + vec3(sin(t.x), sin(t.y), 0.0) * 0.16 * far; fuzz = 0.3;
        } else if (stuff > 4.5 && stuff < 5.5) { brass = 0.8; shine = 0.5; tone *= 0.5; grainHere *= 0.35; }
        else if (stuff > 5.5 && stuff < 6.5) { shine = 0.56; tone *= 0.6; grainHere *= 0.25; }
        else if (stuff > 6.5) { float hair = texture2D(grain, gp * vec2(9.0, 4.0)).b - 0.5; tone = hair * 0.34 + tone * 0.4; grainHere = vec3(hair, -hair, grainHere.b) * 0.5; fuzz = 0.55; }
        diffuseColor.rgb *= 1.0 + tone;`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = clamp(roughnessFactor - shine, 0.05, 1.0);')
      .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor = max(metalnessFactor, brass);')
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        normal = normalize(normal + grainHere * 0.55 * ${A});
        // soft things catch light at their edges
        diffuseColor.rgb += diffuseColor.rgb * fuzz * pow(1.0 - clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0), 2.5) * 1.6;`);
  };
  m.customProgramCacheKey = () => `grain${amount}${mixed}`;
  return m;
}

function matrix({ p = [0, 0, 0], r = [0, 0, 0], s = 1 }: Place) {
  const scale = typeof s === 'number' ? new THREE.Vector3(s, s, s) : new THREE.Vector3(...s);
  return new THREE.Matrix4().compose(new THREE.Vector3(...p), new THREE.Quaternion().setFromEuler(new THREE.Euler(...r, 'YXZ')), scale);
}

// ---- painted surfaces ----

export function paint(w: number, h: number, draw: (c: CanvasRenderingContext2D, w: number, h: number) => void, repeat?: [number, number]) {
  const canvas = Object.assign(document.createElement('canvas'), { width: w, height: h });
  draw(canvas.getContext('2d')!, w, h);
  const t = new THREE.CanvasTexture(canvas);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...repeat); }
  return t;
}

export function panel(group: THREE.Object3D, w: number, h: number, map: THREE.Texture, place: Place, opts: { lit?: boolean; clear?: boolean; round?: boolean } = {}) {
  const g = opts.round ? new THREE.CircleGeometry(w / 2, 48) : new THREE.PlaneGeometry(w, h);
  const material = opts.lit === false
    ? new THREE.MeshBasicMaterial({ map, transparent: !!opts.clear, toneMapped: false, depthWrite: !opts.clear })
    // The picture is also used as a height map, so gaps between boards and tiles have depth.
    : new THREE.MeshStandardMaterial({ map, bumpMap: opts.clear ? null : map, bumpScale: 1.6, roughness: opts.clear ? 0.95 : 0.66, transparent: !!opts.clear, depthWrite: !opts.clear });
  const mesh = new THREE.Mesh(g, material);
  mesh.applyMatrix4(matrix(place));
  mesh.receiveShadow = opts.lit !== false;
  group.add(mesh);
  return mesh;
}

export const FLAT: V3 = [-Math.PI / 2, 0, 0];

/** Soft dark patch under furniture. */
export function contact(group: THREE.Object3D, w: number, d: number, p: V3, strength = 0.5) {
  const map = paint(64, 64, (c) => {
    const g = c.createRadialGradient(32, 32, 4, 32, 32, 32);
    g.addColorStop(0, `rgba(20,10,5,${strength})`); g.addColorStop(0.55, `rgba(20,10,5,${strength * 0.6})`); g.addColorStop(1, 'rgba(20,10,5,0)');
    c.fillStyle = g; c.fillRect(0, 0, 64, 64);
  });
  const m = panel(group, w, d, map, { p, r: FLAT }, { lit: false, clear: true });
  m.renderOrder = 1;
  return m;
}

export function planks(base: string, line: string, boards = 6, seed = 3) {
  const random = rng(seed);
  return (c: CanvasRenderingContext2D, w: number, h: number) => {
    const col = new THREE.Color();
    for (let i = 0; i < boards; i++) {
      const y = (i * h) / boards, bh = h / boards;
      let x = -random() * w * 0.5;
      while (x < w) {
        const len = w * (0.45 + random() * 0.4);
        col.set(base).offsetHSL((random() - 0.5) * 0.015, 0, (random() - 0.5) * 0.07);
        c.fillStyle = `#${col.getHexString()}`; c.fillRect(x, y, len, bh);
        c.strokeStyle = line; c.globalAlpha = 0.18; c.lineWidth = 1.5;
        for (let g = 0; g < 5; g++) { const gy = y + random() * bh; c.beginPath(); c.moveTo(x, gy); c.bezierCurveTo(x + len / 3, gy + 5, x + len / 1.5, gy - 5, x + len, gy); c.stroke(); }
        c.globalAlpha = 0.75; c.lineWidth = 2; c.strokeRect(x, y, len, bh); c.globalAlpha = 1;
        x += len;
      }
    }
  };
}

/** A round rug: rings of repeated motifs. */
export function rug(rings: { r: number; fill: string; motif?: 'petal' | 'dot' | 'zig'; n?: number; ink?: string }[]) {
  return (c: CanvasRenderingContext2D, w: number) => {
    const R = w / 2;
    c.translate(R, R);
    for (const ring of rings) {
      c.fillStyle = ring.fill; c.beginPath(); c.arc(0, 0, ring.r * R, 0, 7); c.fill();
      if (!ring.motif) continue;
      const n = ring.n ?? 24; c.fillStyle = ring.ink ?? '#fff';
      for (let i = 0; i < n; i++) {
        c.save(); c.rotate((i / n) * Math.PI * 2); c.translate(0, -ring.r * R + R * 0.055);
        const s = R * 0.036;
        c.beginPath();
        if (ring.motif === 'petal') { c.moveTo(0, -s); c.quadraticCurveTo(s * 1.3, 0, 0, s * 1.5); c.quadraticCurveTo(-s * 1.3, 0, 0, -s); }
        else if (ring.motif === 'dot') c.arc(0, 0, s * 0.6, 0, 7);
        else { const half = (Math.PI * ring.r * R) / n; c.moveTo(-half, s); c.lineTo(0, -s); c.lineTo(half, s); }
        c.fill(); c.restore();
      }
    }
  };
}

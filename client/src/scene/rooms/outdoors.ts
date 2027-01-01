import * as THREE from 'three';
import { CLOCK, Kit, paint, panel, rng, sideOf, FLAT, type Side } from '../kit.ts';

type V3 = [number, number, number];
type Draw = (c: CanvasRenderingContext2D, w: number, h: number) => void;

/** The whole sky, all the way round, with whatever stands on the horizon (halfway up the picture). */
export function dome(g: THREE.Group, draw: Draw, turn = 0) {
  const m = new THREE.Mesh(new THREE.SphereGeometry(70, 48, 24), new THREE.MeshBasicMaterial({ map: paint(2048, 1024, draw), side: THREE.BackSide, fog: false, toneMapped: false, depthWrite: false }));
  m.rotation.y = turn; m.scale.x = -1; m.renderOrder = -5; m.userData.side = 'far' satisfies Side;
  g.add(m);
  return m;
}
export function clouds(c: CanvasRenderingContext2D, w: number, r: () => number, n: number, y0: number, y1: number, color: string, size = 1) {
  for (let i = 0; i < n; i++) {
    const x = r() * w, y = y0 + r() * (y1 - y0), s = (26 + r() * 40) * size;
    for (let j = 0; j < 16; j++) { const px = x + (r() - 0.5) * s * 5, py = y + (r() - 0.5) * s * 0.55, q = s * (0.3 + r() * 0.5); for (const ox of [-w, 0, w]) { const g = c.createRadialGradient(px + ox, py, 0, px + ox, py, q); g.addColorStop(0, color); g.addColorStop(1, color.replace(/[\d.]+\)$/, '0)')); c.fillStyle = g; c.fillRect(px + ox - q, py - q, q * 2, q * 2); } }
  }
}
/** A line of hills whose two ends meet. */
export function hills(c: CanvasRenderingContext2D, w: number, base: number, height: number, color: string, seed: number, down: number) {
  c.fillStyle = color; c.beginPath(); c.moveTo(0, base + down);
  for (let x = 0; x <= w; x += 8) { const a = (x / w) * Math.PI * 2; c.lineTo(x, base - height * (0.5 + 0.28 * Math.sin(a * 3 + seed) + 0.17 * Math.sin(a * 7 + seed * 2.1) + 0.08 * Math.sin(a * 17 + seed * 3))); }
  c.lineTo(w, base + down); c.fill();
}
export function ground(g: THREE.Group, map: THREE.Texture, size = 120) {
  const m = panel(g, size, size, map, { p: [0, 0, 0], r: FLAT }); m.userData.side = 'mid' satisfies Side; return m;
}

/** A breeze: the top of each blade or leaf moves, the foot stays. */
function breeze<T extends THREE.Material>(m: T, amount: number, foot: boolean): T {
  m.onBeforeCompile = (s) => {
    s.uniforms.time = CLOCK;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float time;').replace('#include <begin_vertex>', `#include <begin_vertex>
      vec3 spot = (instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz; float gust = sin(time * 1.1 + spot.x * 0.5 + spot.z * 0.35) * 0.6 + sin(time * 2.7 + spot.x * 2.1 + spot.y) * 0.4;
      transformed.x += gust * ${amount.toFixed(3)} * ${foot ? 'position.y' : '(0.5 + uv.y)'}; transformed.y += gust * ${(amount * 0.3).toFixed(3)} * ${foot ? '0.0' : 'uv.x'};`);
  };
  m.customProgramCacheKey = () => `breeze${amount}${foot}`;
  return m;
}

/** Leaves and blossom: many small cut-out pictures, lit by where they sit on the tree. */
export function foliage(g: THREE.Object3D, clumps: { p: V3; r: number }[], o: { map: THREE.Texture; n: number; size: number; light: string; dark: string; sun?: V3; seed?: number; side?: Side; shadow?: boolean }) {
  const r = rng(o.seed ?? 3), sun = new THREE.Vector3(...(o.sun ?? [0.4, 0.9, 0.3])).normalize(), light = new THREE.Color(o.light), dark = new THREE.Color(o.dark);
  const groups = new Map<string, typeof clumps>();
  for (const c of clumps) {
    // Clumps that can come between the camera and the table are kept apart, so each can be hidden.
    const near = Math.hypot(c.p[0], c.p[2]) < 8.5, side = o.side ?? (near ? 'over' : sideOf(new THREE.Box3().setFromCenterAndSize(new THREE.Vector3(...c.p), new THREE.Vector3(1, 1, 1))));
    const key = side === 'over' ? `over${Math.round(c.p[0] / 2.4)},${Math.round(c.p[2] / 2.4)}` : side;
    groups.set(key, [...(groups.get(key) ?? []), c]);
  }
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), v = new THREE.Vector3(), at = new THREE.Vector3(), s = new THREE.Vector3(), color = new THREE.Color(), Z = new THREE.Vector3(0, 0, 1), spin = new THREE.Quaternion();
  const material = breeze(new THREE.MeshBasicMaterial({ map: o.map, alphaTest: 0.45, side: THREE.DoubleSide }), 0.07, false);
  for (const [key, list] of groups) {
    const total = list.reduce((a, c) => a + Math.round(o.n * c.r * c.r), 0);
    const mesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), material, total);
    let i = 0; const centre = new THREE.Vector3();
    for (const c of list) {
      centre.addScaledVector(at.set(...c.p), 1 / list.length);
      for (let j = Math.round(o.n * c.r * c.r); j--;) {
        v.set(r() - 0.5, r() - 0.5, r() - 0.5).normalize();
        const depth = 0.55 + r() * 0.45;
        at.set(...c.p).addScaledVector(v, c.r * depth); at.y -= (at.y - c.p[1]) * 0.3;
        q.setFromUnitVectors(Z, v.clone().add(at.clone().set(r() - 0.5, r() - 0.5, r() - 0.5).multiplyScalar(1.1)).normalize());
        spin.setFromAxisAngle(Z, r() * 6.28); q.multiply(spin);
        at.set(...c.p).addScaledVector(v, c.r * depth); at.y -= (at.y - c.p[1]) * 0.3;
        m.compose(at, q, s.setScalar(o.size * (0.7 + r() * 0.6)));
        mesh.setMatrixAt(i, m);
        const lit = Math.max(0, Math.min(1, (v.dot(sun) * 0.5 + 0.5) * depth * 1.05 - 0.08 + (r() - 0.5) * 0.22));
        mesh.setColorAt(i++, color.copy(dark).lerp(light, lit));
      }
    }
    mesh.castShadow = o.shadow ?? false;
    mesh.userData.side = key.startsWith('over') ? 'over' : key; mesh.userData.centre = centre;
    g.add(mesh);
  }
}
export function leafMap(draw: (c: CanvasRenderingContext2D, r: () => number) => void, seed = 2) {
  return paint(128, 128, (c) => { const r = rng(seed); for (let i = 0; i < 34; i++) { const a = i * 2.4, d = Math.sqrt(i / 34) * 48; c.save(); c.translate(64 + Math.cos(a) * d, 64 + Math.sin(a) * d); c.rotate(r() * 6.28); draw(c, r); c.restore(); } });
}
export const greenLeaves = () => leafMap((c, r) => { c.fillStyle = `hsl(0 0% ${72 + r() * 28}%)`; c.beginPath(); c.ellipse(0, 0, 13, 6, 0, 0, 7); c.fill(); });
export const blossom = () => leafMap((c, r) => { const v = 86 + r() * 14; for (let i = 0; i < 5; i++) { c.rotate(1.2566); c.fillStyle = `hsl(345 ${r() * 40}% ${v}%)`; c.beginPath(); c.ellipse(0, -5.4, 4.3, 5.6, 0, 0, 7); c.fill(); } c.fillStyle = '#f0a9bb'; c.beginPath(); c.arc(0, 0, 1.7, 0, 7); c.fill(); });

/** Tufts of grass or flowers scattered on the ground, away from the table. */
export function tufts(g: THREE.Group, o: { n: number; from: number; to: number; light: string; dark: string; seed?: number; map?: THREE.Texture; size?: number; keepOff?: (x: number, z: number) => boolean }) {
  const r = rng(o.seed ?? 8), light = new THREE.Color(o.light), dark = new THREE.Color(o.dark), color = new THREE.Color();
  const map = o.map ?? paint(64, 64, (c) => { for (let i = 0; i < 11; i++) { const x = 8 + i * 4.8, h = 26 + ((i * 17) % 30); const s = c.createLinearGradient(0, 64, 0, 64 - h); s.addColorStop(0, '#b4b4b4'); s.addColorStop(1, '#fff'); c.fillStyle = s; c.beginPath(); c.moveTo(x - 2.8, 64); c.quadraticCurveTo(x, 64 - h * 0.5, x + ((i * 7) % 13) - 6, 64 - h); c.quadraticCurveTo(x + 2, 64 - h * 0.5, x + 2.8, 64); c.fill(); } });
  const a = new THREE.PlaneGeometry(1, 1).translate(0, 0.5, 0), mesh = new THREE.InstancedMesh(a, breeze(new THREE.MeshBasicMaterial({ map, alphaTest: 0.4, side: THREE.DoubleSide }), 0.16, true), o.n);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Vector3(), s = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0);
  for (let i = 0; i < o.n;) {
    const d = o.from + (o.to - o.from) * r() ** 1.4, t = r() * 6.283, x = Math.sin(t) * d, z = Math.cos(t) * d;
    if (o.keepOff?.(x, z)) { mesh.setMatrixAt(i++, m.makeScale(0, 0, 0)); continue; }
    const k = (o.size ?? 0.26) * (0.6 + r() * 0.8);
    mesh.setMatrixAt(i, m.compose(p.set(x, 0, z), q.setFromAxisAngle(Y, r() * 3.14), s.set(k, k, k))); mesh.setColorAt(i++, color.copy(dark).lerp(light, r()));
  }
  mesh.userData.side = 'mid' satisfies Side; g.add(mesh);
}

/** A tree that is far enough away never to be in the way. */
export function backTree(k: Kit, p: V3, h: number, bark: string, r: () => number) {
  const top: V3[] = [];
  k.side = 'far';
  k.limb([[p[0], 0, p[2]], [p[0] + 0.12 * h * (r() - 0.5), h * 0.3, p[2]], [p[0], h * 0.55, p[2]]], 0.055 * h, 0.03 * h, bark, 7);
  for (let i = 0; i < 4; i++) { const a = i * 1.7 + r() * 2, e: V3 = [p[0] + Math.sin(a) * h * 0.3, h * (0.68 + r() * 0.16), p[2] + Math.cos(a) * h * 0.3]; k.limb([[p[0], h * 0.42, p[2]], [p[0] + Math.sin(a) * h * 0.13, h * 0.58, p[2] + Math.cos(a) * h * 0.13], e], 0.028 * h, 0.012 * h, bark, 6); top.push(e); }
  k.side = null;
  return [...top, [p[0], h * 0.86, p[2]] as V3].map((q) => ({ p: q, r: h * 0.25 }));
}
/** A sheet of water that moves, brighter where it catches the light. */
export function water(g: THREE.Group, w: number, d: number, p: V3, deep: string, bright: string, foam = false) {
  const map = paint(256, 256, (c) => { const r = rng(4); c.fillStyle = deep; c.fillRect(0, 0, 256, 256); c.strokeStyle = bright; for (let i = 0; i < 80; i++) { const x = r() * 256, y = r() * 256, l = 12 + r() * 46; c.globalAlpha = 0.12 + r() * 0.4; c.lineWidth = 1 + r() * 2; for (const ox of [-256, 0, 256]) { c.beginPath(); c.moveTo(x + ox, y); c.quadraticCurveTo(x + ox + l / 2, y - 3 - r() * 3, x + ox + l, y); c.stroke(); } } }, [w / 5, d / 5]);
  const m = panel(g, w, d, map, { p, r: FLAT }); (m.material as THREE.MeshStandardMaterial).roughness = 0.14; m.userData.side = 'far' satisfies Side;
  let edge: THREE.Mesh | null = null;
  if (foam) { edge = panel(g, w, 2.6, paint(512, 64, (c) => { const r = rng(6); for (let i = 0; i < 260; i++) { c.fillStyle = `rgba(255,255,255,${0.12 + r() * 0.5})`; c.beginPath(); c.ellipse(r() * 512, 40 + Math.sin(i) * 9 + r() * 8, 7 + r() * 13, 2 + r() * 3, 0, 0, 7); c.fill(); } }, [w / 9, 1]), { p: [p[0], p[1] + 0.012, p[2] + d / 2 - 0.6], r: FLAT }, { clear: true }); edge.userData.side = 'far'; }
  const z = edge?.position.z ?? 0;
  return (t: number) => { map.offset.set(t * 0.006, Math.sin(t * 0.25) * 0.03 + t * 0.012); if (edge) { edge.position.z = z + Math.sin(t * 0.7) * 0.45; (edge.material as THREE.MeshStandardMaterial).opacity = 0.75 + Math.sin(t * 0.7) * 0.2; } };
}

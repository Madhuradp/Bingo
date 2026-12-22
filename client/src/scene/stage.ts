import * as THREE from 'three';
import type { RoomId } from '../../../shared/types.ts';
import { Person } from './people.ts';
import { BUILDERS } from './rooms/index.ts';
import { SEAT_R, seatSpot, type BuiltRoom } from './rooms/common.ts';
import { rng } from './kit.ts';

export type Shot = 'wide' | 'seat' | 'floor';
export interface SceneState {
  room: RoomId;
  shot: Shot;
  /** My chair, or null when I'm only looking in. Everyone else is placed relative to it. */
  mySeat: number | null;
  meId: string;
  people: { id: string; seat: number; bot: boolean; cards: number; tapped: number; cheer: boolean }[];
  activeId: string | null;
  floor: { total: number; seed: string; taken: { i: number; by: string }[] } | null;
}
export interface Rect { x: number; y: number; w: number; h: number }

const CHITS = 80;
const TOSS = 0.75;

/** Where chit `i` of `n` lands: evenly spread, slightly untidy. */
function landing(i: number, n: number, seed: string) {
  let h = 0; for (const c of seed) h = (h * 31 + c.charCodeAt(0)) | 0;
  const r = rng(h + i * 977), a = i * 2.39996 + (h % 7), d = 0.97 * Math.sqrt((i + 0.6) / n);
  return { x: Math.sin(a) * d + (r() - 0.5) * 0.05, z: Math.cos(a) * d + (r() - 0.5) * 0.05, turn: r() * 6.3, delay: r() * 0.35 };
}

export class Stage {
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(45, 1, 0.1, 60);
  private roomGroup = new THREE.Group();
  private roomId: RoomId | null = null;
  private room!: BuiltRoom;
  private key = new THREE.SpotLight('#fff', 30, 14, 0.95, 0.75, 1.4);
  private sky = new THREE.HemisphereLight('#fff', '#444', 1);
  private people = new Map<string, Person>();
  private leaving: Person[] = [];
  private chits: THREE.InstancedMesh;
  private flights: { from: THREE.Vector3; to: THREE.Vector3; t: number }[] = [];
  private grabbed = new Map<number, { by: string; t: number }>();
  private floorSeed = ''; private floorT = 0;
  private state: SceneState | null = null;
  private rect: Rect = { x: 0, y: 0, w: 1, h: 1 };
  private size = { w: 1, h: 1 };
  private cam = { d: 12, e: 0.4, ox: 0, oy: 0, tx: 0, ty: 0.6, tz: 0, ready: false };
  private anchors = new Map<string, HTMLElement>();
  private clock = 0; private last = 0; private frame = 0; private slow = 0; private drawn = 0;
  private quality = Math.min(devicePixelRatio || 1, 2);
  private calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  private shake = 0;
  running = true;

  constructor(private canvas: HTMLCanvasElement) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.shadowMap.autoUpdate = false;
    this.renderer.toneMapping = THREE.NeutralToneMapping;
    this.key.castShadow = true;
    this.key.shadow.mapSize.set(1024, 1024); this.key.shadow.bias = -0.0006; this.key.shadow.normalBias = 0.025; this.key.shadow.radius = 5;
    this.key.shadow.camera.near = 1; this.key.shadow.camera.far = 12;
    this.scene.add(this.roomGroup, this.key, this.key.target, this.sky);
    // a folded chit: two leaves, not quite shut
    const leaf = new THREE.BoxGeometry(0.17, 0.006, 0.12);
    this.chits = new THREE.InstancedMesh(leaf, new THREE.MeshStandardMaterial({ color: '#fdfbf4', roughness: 0.75, emissive: '#fff4dd', emissiveIntensity: 0.12 }), CHITS * 2);
    this.chits.castShadow = true; this.chits.frustumCulled = false; this.chits.count = 0;
    this.scene.add(this.chits);
    canvas.addEventListener('webglcontextlost', (e) => e.preventDefault());
    this.frame = requestAnimationFrame(this.loop);
  }

  anchor(key: string, el: HTMLElement | null) { if (el) this.anchors.set(key, el); else this.anchors.delete(key); }

  resize(w: number, h: number) {
    this.size = { w, h };
    this.renderer.setPixelRatio(this.quality);
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
  }
  /** The part of the screen not covered by panels. The view is framed to fit inside it. */
  frameIn(rect: Rect) { this.rect = rect; }

  private place(seat: number) {
    const rel = this.state?.mySeat == null ? seat : (seat - this.state.mySeat + 8) % 8;
    const [x, z] = seatSpot(rel);
    return new THREE.Vector3(x, 0, z);
  }
  /** In through the door, round the outside of the chairs, to the seat. */
  private route(spot: THREE.Vector3) {
    const pts = this.room.door.map(([x, z]) => new THREE.Vector3(x, 0, z));
    const R = 3.0, a0 = Math.atan2(pts.at(-1)!.x, pts.at(-1)!.z), a1 = Math.atan2(spot.x, spot.z);
    const turn = (a1 < 0 ? a1 + Math.PI * 2 : a1) - a0; // always behind the table, never across the viewer
    const steps = Math.ceil(Math.abs(turn) / 0.35);
    for (let i = 0; i <= steps; i++) { const a = a0 + (turn * i) / Math.max(1, steps); pts.push(new THREE.Vector3(Math.sin(a) * R, 0, Math.cos(a) * R)); }
    return pts;
  }

  private setRoom(id: RoomId) {
    if (this.roomId === id) return;
    this.roomId = id;
    this.roomGroup.traverse((o) => {
      const m = o as THREE.Mesh;
      m.geometry?.dispose();
      if (m.material) for (const x of [m.material].flat() as THREE.MeshStandardMaterial[]) { x.map?.dispose(); x.dispose(); }
    });
    this.scene.remove(this.roomGroup);
    this.roomGroup = new THREE.Group();
    this.room = BUILDERS[id](this.roomGroup);
    this.scene.add(this.roomGroup);
    this.scene.background = new THREE.Color(this.room.background);
    this.renderer.toneMappingExposure = this.room.exposure ?? 1.05;
    this.key.color.set(this.room.key.color); this.key.intensity = this.room.key.power; this.key.position.set(...this.room.key.from);
    this.sky.color.set(this.room.sky[0]); this.sky.groundColor.set(this.room.sky[1]); this.sky.intensity = this.room.sky[2];
    this.people.forEach((p) => p.dispose()); this.people.clear();
    this.leaving.forEach((p) => p.dispose()); this.leaving = [];
    this.flights = [];
  }

  update(s: SceneState) {
    const first = !this.state, moved = this.state?.mySeat !== s.mySeat, newRoom = this.roomId !== s.room;
    this.state = s;
    this.setRoom(s.room);
    if (moved) { this.people.forEach((p) => p.dispose()); this.people.clear(); }
    const pose = { seatHeight: this.room.seatHeight, tableHeight: this.room.tableHeight, floor: this.room.floor, reach: SEAT_R };
    const here = new Set(s.people.map((p) => p.id));
    for (const [id, p] of this.people) if (!here.has(id)) {
      this.people.delete(id);
      p.exit(this.route(this.place(p.seat)).reverse());
      this.leaving.push(p);
    }
    for (const p of s.people) {
      let who = this.people.get(p.id);
      if (!who) {
        const spot = this.place(p.seat);
        const walk = !first && !moved && !newRoom && !this.calm;
        who = new Person(p.id, p.seat, p.bot, spot, pose, walk ? this.route(spot) : null);
        this.scene.add(who.root);
        this.people.set(p.id, who);
      }
      who.tapped = p.tapped >= 0; who.tapSlot = Math.max(0, p.tapped); who.cheering = p.cheer; who.active = p.id === s.activeId;
    }
    const active = s.activeId ? this.people.get(s.activeId) : null;
    for (const [id, who] of this.people) who.lookAt = active && id !== s.activeId ? active.headTop(new THREE.Vector3()) : null;

    if (s.floor) {
      if (s.floor.seed !== this.floorSeed) { this.floorSeed = s.floor.seed; this.floorT = 0; this.grabbed.clear(); }
      for (const { i, by } of s.floor.taken) if (!this.grabbed.has(i)) this.grabbed.set(i, { by, t: 0 });
    } else { this.floorSeed = ''; this.grabbed.clear(); }
  }

  /** A chit slides across the table. */
  pass(from: string, to: string) {
    const a = this.people.get(from), b = this.people.get(to);
    if (!a || !b) return;
    a.push();
    this.flights.push({ from: this.pile(a.seat, 0), to: this.pile(b.seat, 0), t: 0 });
  }
  thump() { if (!this.calm) this.shake = 1; }

  /** Where a player's own chits lie on the table. */
  private pile(seat: number, i: number) {
    const spot = this.place(seat).normalize(), side = new THREE.Vector3(spot.z, 0, -spot.x);
    const n = i - 1.5;
    return spot.clone().multiplyScalar(0.84).addScaledVector(side, n * 0.09).setY(this.room.tableHeight + 0.012 + (i % 5) * 0.012);
  }

  private points(): THREE.Vector3[] {
    const s = this.state!, y = this.room.tableHeight, out: THREE.Vector3[] = [];
    if (s.shot === 'floor') { for (let i = 0; i < 12; i++) out.push(new THREE.Vector3(Math.sin(i * 0.524) * 1.07, y, Math.cos(i * 0.524) * 1.07)); return out; }
    const everyone = s.shot === 'wide';
    for (let i = 0; i < 8; i++) {
      const p = this.place(i);
      const taken = s.people.some((q) => q.seat === i);
      if (!everyone && (!taken || i === s.mySeat)) continue; // my own back can slip off the bottom
      const wide = i === 0 ? 1 : 1.14;
      out.push(p.clone().multiplyScalar(wide).setY(this.room.seatHeight + (everyone ? 1.25 : 1.42)), p.clone().multiplyScalar(wide).setY(0.3));
    }
    for (let i = 0; i < 8; i++) out.push(new THREE.Vector3(Math.sin(i * 0.785) * 1.32, y, Math.cos(i * 0.785) * 1.32));
    if (everyone) out.push(new THREE.Vector3(0, 3.7, -4.5), new THREE.Vector3(-3.6, 1, -4), new THREE.Vector3(3.6, 1, -4));
    return out;
  }

  /** Find the closest camera position where everything that matters fits in the free part of the screen. */
  private aim() {
    const s = this.state!, tall = this.size.h > this.size.w;
    const e = s.shot === 'floor' ? 1.18 : s.shot === 'wide' ? (tall ? 0.36 : 0.32) : tall ? 0.6 : 0.52;
    const fov = tall ? 50 : 38, f = this.size.h / 2 / Math.tan((fov * Math.PI) / 360);
    const target = new THREE.Vector3(0, s.shot === 'floor' ? this.room.tableHeight : 0.6, 0);
    const back = new THREE.Vector3(0, Math.sin(e), Math.cos(e)), up = new THREE.Vector3(0, Math.cos(e), -Math.sin(e));
    const pts = this.points().map((p) => p.sub(target));
    const box = (d: number) => {
      let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
      for (const p of pts) { const z = d - p.dot(back); if (z < 0.3) return null; const x = (p.x / z) * f, y = (p.dot(up) / z) * f; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
      return { x0, x1, y0, y1 };
    };
    let lo = 2, hi = 40;
    for (let i = 0; i < 22; i++) { const d = (lo + hi) / 2, b = box(d); if (b && b.x1 - b.x0 < this.rect.w && b.y1 - b.y0 < this.rect.h) hi = d; else lo = d; }
    const b = box(hi)!;
    return { d: hi, e, fov, ox: this.rect.x + this.rect.w / 2 - this.size.w / 2 - (b.x0 + b.x1) / 2, oy: this.size.h / 2 - (this.rect.y + this.rect.h / 2) - (b.y0 + b.y1) / 2, target };
  }

  private moveCamera(dt: number) {
    const a = this.aim(), c = this.cam, k = c.ready && !this.calm ? 1 - Math.exp(-dt * 3.2) : 1;
    c.ready = true;
    c.d += (a.d - c.d) * k; c.e += (a.e - c.e) * k; c.ox += (a.ox - c.ox) * k; c.oy += (a.oy - c.oy) * k; c.ty += (a.target.y - c.ty) * k;
    this.shake = Math.max(0, this.shake - dt * 2.5);
    const sway = this.calm || this.state!.shot === 'floor' ? 0 : Math.sin(this.clock * 0.22) * (this.state!.shot === 'wide' ? 0.05 : 0.015);
    const jolt = Math.sin(this.clock * 55) * this.shake * 0.03;
    this.camera.fov = a.fov;
    this.camera.position.set(Math.sin(sway) * Math.cos(c.e) * c.d, c.ty + Math.sin(c.e) * c.d + jolt, Math.cos(sway) * Math.cos(c.e) * c.d);
    this.camera.lookAt(0, c.ty, 0);
    this.camera.updateProjectionMatrix();
    // Slide the picture so the table sits in the middle of the free space.
    this.camera.projectionMatrix.elements[8] = (-2 * c.ox) / this.size.w;
    this.camera.projectionMatrix.elements[9] = (-2 * c.oy) / this.size.h;
    this.camera.projectionMatrixInverse.copy(this.camera.projectionMatrix).invert();
    this.camera.updateMatrixWorld();
  }

  private drawChits(dt: number) {
    const s = this.state!, y = this.room.tableHeight + 0.012;
    let n = 0;
    const base = new THREE.Matrix4(), top = new THREE.Matrix4(), q = new THREE.Quaternion(), one = new THREE.Vector3(1, 1, 1);
    const lid = new THREE.Matrix4().makeTranslation(0, 0.014, 0).multiply(new THREE.Matrix4().makeRotationZ(0.1));
    const put = (p: THREE.Vector3, turn: number, tumble = 0, size = 1) => {
      if (n >= CHITS) return;
      q.setFromEuler(new THREE.Euler(tumble, turn, tumble * 0.7, 'YXZ'));
      base.compose(p, q, one.setScalar(size)); this.chits.setMatrixAt(n * 2, base); this.chits.setMatrixAt(n * 2 + 1, top.multiplyMatrices(base, lid)); n++;
    };
    if (s.floor) {
      this.floorT += dt;
      for (let i = 0; i < s.floor.total; i++) {
        const l = landing(i, s.floor.total, s.floor.seed), g = this.grabbed.get(i);
        const p = new THREE.Vector3(l.x, y, l.z);
        if (g) {
          g.t = Math.min(1, g.t + dt * 2.6);
          const who = this.people.get(g.by); if (!who || g.t >= 1) continue;
          p.lerp(this.place(who.seat).setY(y + 0.25), g.t * g.t); p.y += Math.sin(g.t * Math.PI) * 0.3; put(p, l.turn + g.t * 2);
        } else {
          const f = this.calm ? 1 : Math.min(1, Math.max(0, (this.floorT - l.delay) / TOSS));
          p.multiplyScalar(0.25 + 0.75 * f).setY(y + (1 - f) * (1 - f) * 1.5 + Math.abs(Math.sin(f * Math.PI * 1.5)) * (1 - f) * 0.35); put(p, l.turn - (1 - f) * 8, (1 - f) * 7, 1.12);
        }
      }
    }
    for (const p of s.people) for (let i = 0; i < p.cards; i++) { const who = this.people.get(p.id); if (who?.settled) put(this.pile(p.seat, i), Math.atan2(this.place(p.seat).x, this.place(p.seat).z) + (i - 1.5) * 0.17); }
    this.flights = this.flights.filter((f) => {
      f.t += dt * 2.4; if (f.t >= 1) return false;
      const e = f.t * f.t * (3 - 2 * f.t), p = f.from.clone().lerp(f.to, e); p.y += Math.sin(e * Math.PI) * 0.28; put(p, e * 7, Math.sin(e * Math.PI) * 0.7, 1.35); return true;
    });
    this.chits.count = n * 2; this.chits.instanceMatrix.needsUpdate = true;
  }

  private moveLabels() {
    const v = new THREE.Vector3();
    for (const [key, el] of this.anchors) {
      const [kind, id] = [key[0], key.slice(2)];
      if (kind === 'p') { const who = this.people.get(id); if (!who) continue; who.headTop(v); }
      else if (kind === 'c' && this.state!.floor) { const l = landing(Number(id), this.state!.floor.total, this.state!.floor.seed); v.set(l.x, this.room.tableHeight, l.z); }
      else continue;
      v.project(this.camera);
      let x = (v.x + 1) / 2 * this.size.w;
      if (kind === 'p') { const half = el.offsetWidth / 2 + 4; x = Math.max(half, Math.min(this.size.w - half, x)); } // keep names on the screen
      el.style.transform = `translate(${x.toFixed(1)}px, ${((1 - v.y) / 2 * this.size.h).toFixed(1)}px) translate(-50%, ${kind === 'p' ? '-100%' : '-50%'})`;
    }
  }

  /** Advance and draw one frame. */
  step(dt: number) {
    if (!this.state || this.size.w < 2) return;
    this.clock += dt;
    if (!this.calm || this.clock < 1) this.room.tick?.(this.clock, dt);
    let busy = this.flights.length > 0 || (!!this.state.floor && this.floorT < 1.4);
    for (const p of this.people.values()) {
      busy = p.update(this.clock, dt, this.calm) || busy;
      p.showLegs();
    }
    this.leaving = this.leaving.filter((p) => { busy = p.update(this.clock, dt, this.calm) || busy; p.showLegs(); if (p.gone) { p.dispose(); return false; } return true; });
    this.drawChits(dt);
    this.moveCamera(dt);
    this.moveLabels();
    if (busy || this.drawn < 5 || this.drawn % 12 === 0) this.renderer.shadowMap.needsUpdate = true;
    this.drawn++;
    this.renderer.render(this.scene, this.camera);
  }

  private loop = (now: number) => {
    this.frame = requestAnimationFrame(this.loop);
    if (!this.running || document.hidden) { this.last = now; return; }
    const gap = now - this.last;
    if (gap < 14) return;
    this.last = now;
    this.step(Math.min(0.05, gap / 1000));
    // On a slow device, draw fewer pixels, then drop shadows.
    this.slow = this.slow * 0.96 + (gap > 34 ? 1 : 0) * 0.04;
    if (this.drawn > 60 && this.slow > 0.6) {
      this.slow = 0; this.drawn = 6;
      if (this.quality > 0.8) { this.quality = Math.max(0.75, this.quality * 0.75); this.resize(this.size.w, this.size.h); }
      else if (this.key.castShadow) this.key.castShadow = false;
    }
  };

  dispose() {
    cancelAnimationFrame(this.frame);
    this.people.forEach((p) => p.dispose()); this.leaving.forEach((p) => p.dispose());
    this.renderer.dispose();
  }
}

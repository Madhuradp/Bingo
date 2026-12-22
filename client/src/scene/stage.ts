import * as THREE from 'three';
import type { RoomId } from '../../../shared/types.ts';
import { Person } from './people.ts';
import { BUILDERS } from './rooms/index.ts';
import { SEAT_R, seatSpot, type BuiltRoom } from './rooms/common.ts';
import { REACH, rng, sideOf, type Side } from './kit.ts';

export type Shot = 'wide' | 'seat' | 'floor';
export interface SceneState {
  room: RoomId;
  shot: Shot;
  /** My chair, or null when I'm only looking in. The view is always from there. */
  mySeat: number | null;
  meId: string;
  people: { id: string; seat: number; look: number; bot: boolean; cards: number; tapped: number; cheer: boolean }[];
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
  private camera = new THREE.PerspectiveCamera(45, 1, 0.08, 160);
  private roomGroup = new THREE.Group();
  private roomId: RoomId | null = null;
  private room!: BuiltRoom;
  private key = new THREE.SpotLight('#fff', 30, 14, 0.95, 0.75, 1.4);
  private sun = new THREE.DirectionalLight('#fff', 2);
  private sky = new THREE.HemisphereLight('#fff', '#444', 1);
  private sides: { side: Side; object: THREE.Object3D }[] = [];
  private bounce: THREE.WebGLRenderTarget | null = null;
  private people = new Map<string, Person>();
  private leaving: Person[] = [];
  private chits: THREE.InstancedMesh;
  private flights: { from: THREE.Vector3; to: THREE.Vector3; t: number }[] = [];
  private grabbed = new Map<number, { by: string; t: number }>();
  private floorSeed = ''; private floorT = 0;
  private state: SceneState | null = null;
  private rect: Rect = { x: 0, y: 0, w: 1, h: 1 };
  private size = { w: 1, h: 1 };
  private cam = { d: 12, e: 0.4, az: 0, ox: 0, oy: 0, ty: 0.6, fov: 46, ready: false };
  /** Looking around from my chair: `mix` slides from the table view (0) to my own eyes (1). */
  private look = { on: false, mix: 0, yaw: 0, pitch: -0.25, toYaw: 0, toPitch: -0.25 };
  onLook: ((on: boolean) => void) | undefined;
  private anchors = new Map<string, HTMLElement>();
  private clock = 0; private last = 0; private frame = 0; private slow = 0; private drawn = 0;
  private quality = Math.min(devicePixelRatio || 1, 2);
  private calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  private shake = 0;
  private shadows = true;
  running = true;

  constructor(private canvas: HTMLCanvasElement) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.shadowMap.autoUpdate = false;
    this.renderer.toneMapping = THREE.NeutralToneMapping;
    this.key.castShadow = true;
    this.key.shadow.mapSize.set(1024, 1024); this.key.shadow.bias = -0.0006; this.key.shadow.normalBias = 0.05; this.key.shadow.radius = 5;
    this.key.shadow.camera.near = 1; this.key.shadow.camera.far = 12;
    this.sun.shadow.mapSize.set(2048, 2048); this.sun.shadow.bias = -0.0005; this.sun.shadow.normalBias = 0.04; this.sun.shadow.radius = 4;
    Object.assign(this.sun.shadow.camera, { left: -8, right: 8, top: 8, bottom: -8, near: 1, far: 50 });
    this.scene.add(this.roomGroup, this.key, this.key.target, this.sun, this.sky);
    // a folded chit: two leaves, not quite shut
    const leaf = new THREE.BoxGeometry(0.17, 0.006, 0.12);
    this.chits = new THREE.InstancedMesh(leaf, new THREE.MeshStandardMaterial({ color: '#fdfbf4', roughness: 0.75, emissive: '#fff4dd', emissiveIntensity: 0.12 }), CHITS * 2);
    this.chits.castShadow = true; this.chits.frustumCulled = false; this.chits.count = 0;
    this.scene.add(this.chits);
    canvas.addEventListener('webglcontextlost', (e) => e.preventDefault());
    this.listen();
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

  // ---- looking around ----

  private listen() {
    let id = -1, x = 0, y = 0, moved = false;
    const c = this.canvas;
    c.addEventListener('pointerdown', (e) => { if (id < 0) { id = e.pointerId; x = e.clientX; y = e.clientY; moved = false; c.setPointerCapture(id); } });
    c.addEventListener('pointermove', (e) => {
      if (e.pointerId !== id || this.state?.shot === 'floor') return;
      const dx = e.clientX - x, dy = e.clientY - y;
      if (!moved && Math.hypot(dx, dy) < 7) return;
      if (!moved) { moved = true; x = e.clientX; y = e.clientY; if (!this.look.on) this.lookAround(true); return; }
      x = e.clientX; y = e.clientY;
      const k = 2.4 / Math.min(900, this.size.h);
      this.turn(dx * k, dy * k);
    });
    const up = (e: PointerEvent) => { if (e.pointerId === id) id = -1; };
    c.addEventListener('pointerup', up); c.addEventListener('pointercancel', up);
    c.addEventListener('wheel', (e) => { if (this.state?.shot !== 'floor' && Math.abs(e.deltaY) > 12) this.lookAround(e.deltaY < 0); }, { passive: true });
  }
  /** Turn my head, in radians. */
  turn(yaw: number, pitch: number) {
    this.look.toYaw += yaw;
    this.look.toPitch = Math.max(-1.15, Math.min(1.2, this.look.toPitch + pitch));
  }
  lookAround(on: boolean) {
    if (on === this.look.on || (on && this.state?.shot === 'floor')) return;
    if (on) Object.assign(this.look, { yaw: 0, pitch: -0.25, toYaw: 0, toPitch: -0.25 });
    this.look.on = on;
    this.onLook?.(on);
  }

  private place(seat: number) { const [x, z] = seatSpot(seat); return new THREE.Vector3(x, 0, z); }
  /** Round the outside of the chairs from one direction to another, the short way. */
  private arc(a0: number, a1: number) {
    const R = 2.85, turn = Math.atan2(Math.sin(a1 - a0), Math.cos(a1 - a0)), steps = Math.max(1, Math.ceil(Math.abs(turn) / 0.3));
    return Array.from({ length: steps + 1 }, (_, i) => new THREE.Vector3(Math.sin(a0 + (turn * i) / steps) * R, 0, Math.cos(a0 + (turn * i) / steps) * R));
  }
  /** In through the door and round to a chair. */
  private route(spot: THREE.Vector3) {
    const pts = this.room.door.map(([x, z]) => new THREE.Vector3(x, 0, z)), last = pts.at(-1)!;
    return [...pts, ...this.arc(Math.atan2(last.x, last.z), Math.atan2(spot.x, spot.z))];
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
    const { key, haze } = this.room, light = key.sun ? this.sun : this.key;
    this.key.visible = !key.sun; this.sun.visible = !!key.sun;
    this.key.castShadow = this.sun.castShadow = this.shadows;
    // Eyes get used to lamplight and see white as white; do the same here, or every room turns orange.
    const white = new THREE.Color('#fff');
    this.roomGroup.traverse((o) => { if ((o as THREE.Light).isLight) (o as THREE.Light).color.lerp(white, 0.42); });
    this.sky.color.lerp(white, 0.35); this.sky.groundColor.lerp(new THREE.Color('#8a8078'), 0.5);
    light.color.set(key.color).lerp(white, key.sun ? 0 : 0.5); light.intensity = key.power; light.position.set(...key.from);
    this.scene.fog = haze ? new THREE.Fog(haze.color, haze.from, haze.to) : null;
    this.sky.color.set(this.room.sky[0]); this.sky.groundColor.set(this.room.sky[1]); this.sky.intensity = this.room.sky[2];
    this.people.forEach((p) => p.dispose()); this.people.clear();
    this.leaving.forEach((p) => p.dispose()); this.leaving = [];
    this.flights = [];
    this.sides = this.roomGroup.children.filter((o) => !(o as THREE.Light).isLight)
      .map((object) => ({ object, side: (object.userData.side as Side) ?? sideOf(new THREE.Box3().setFromObject(object)) }));
    // Photograph the room from the table and let that light everything in it.
    this.showSides(true);
    this.scene.environment = null;
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.chits.visible = false;
    const next = pmrem.fromScene(this.scene, 0.05, 0.1, 150, { size: 128, position: new THREE.Vector3(0, 1.7, 0) });
    this.chits.visible = true;
    pmrem.dispose(); this.bounce?.dispose(); this.bounce = next;
    this.scene.environment = next.texture;
    this.scene.environmentIntensity = this.room.bounce ?? 0.7;
    this.drawn = 0;
  }

  /** From the table view, hide whatever stands between the camera and the table. */
  private showSides(all: boolean) {
    const p = this.camera.position, out = { n: -p.z, s: p.z, w: -p.x, e: p.x };
    for (const { side, object } of this.sides) {
      if (side === 'over') { // leaves overhead: hide only the ones between the camera and the table
        const c = object.userData.centre as THREE.Vector3, far = Math.hypot(p.x, p.z) || 1, r = (c.x * p.x + c.z * p.z) / far;
        object.visible = all || c.y - 1.15 > 0.9 + (p.y - 0.9) * (r / far);
        continue;
      }
      object.visible = all || side === 'mid' || side === 'far' ? true : side === 'top' ? p.y < 3.4 : out[side] < REACH[side] - 1.5;
    }
  }

  update(s: SceneState) {
    const first = this.state?.meId !== s.meId, moved = this.state?.mySeat !== s.mySeat, newRoom = this.roomId !== s.room;
    this.state = s;
    this.setRoom(s.room);
    if (s.shot === 'floor' || (moved && !first)) this.lookAround(false);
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
        const walk = !first && !newRoom && !this.calm; // whoever was here before me is already sitting
        who = new Person(p.id, p.seat, p.look, p.bot, spot, pose, walk ? this.route(spot) : null);
        this.scene.add(who.root);
        this.people.set(p.id, who);
      } else if (who.seat !== p.seat) {
        const spot = this.place(p.seat), from = who.root.position;
        who.moveTo(p.seat, spot, this.arc(Math.atan2(from.x, from.z), Math.atan2(spot.x, spot.z)));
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
    return out;
  }

  /** Find the closest camera position where everything that matters fits in the free part of the screen. */
  private aim() {
    const s = this.state!, tall = this.size.h > this.size.w;
    const e = s.shot === 'floor' ? 1.18 : s.shot === 'wide' ? (tall ? 0.34 : 0.3) : tall ? 0.56 : 0.47;
    const fov = tall ? 58 : 48, f = this.size.h / 2 / Math.tan((fov * Math.PI) / 360);
    const az = -((s.mySeat ?? 0) * Math.PI) / 4;
    const target = new THREE.Vector3(0, s.shot === 'floor' ? this.room.tableHeight : 0.6, 0);
    const back = new THREE.Vector3(0, Math.sin(e), Math.cos(e)), up = new THREE.Vector3(0, Math.cos(e), -Math.sin(e)), Y = new THREE.Vector3(0, 1, 0);
    const pts = this.points().map((p) => p.applyAxisAngle(Y, -az).sub(target));
    if (s.shot === 'wide') pts.push(...[[0, 3.3, -4.3], [-3.4, 1, -3.6], [3.4, 1, -3.6]].map(([x, y, z]) => new THREE.Vector3(x, y, z).sub(target)));
    const box = (d: number) => {
      let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
      for (const p of pts) { const z = d - p.dot(back); if (z < 0.3) return null; const x = (p.x / z) * f, y = (p.dot(up) / z) * f; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
      return { x0, x1, y0, y1 };
    };
    let lo = 2, hi = 40;
    for (let i = 0; i < 22; i++) { const d = (lo + hi) / 2, b = box(d); if (b && b.x1 - b.x0 < this.rect.w && b.y1 - b.y0 < this.rect.h) hi = d; else lo = d; }
    const b = box(hi)!;
    return { d: hi, e, az, fov, ox: this.rect.x + this.rect.w / 2 - this.size.w / 2 - (b.x0 + b.x1) / 2, oy: this.size.h / 2 - (this.rect.y + this.rect.h / 2) - (b.y0 + b.y1) / 2, ty: target.y };
  }

  private moveCamera(dt: number) {
    const a = this.aim(), c = this.cam, l = this.look, snap = !c.ready || this.calm;
    const ease = (speed: number) => (snap ? 1 : 1 - Math.exp(-dt * speed)), k = ease(3.2);
    c.ready = true;
    c.d += (a.d - c.d) * k; c.e += (a.e - c.e) * k; c.ox += (a.ox - c.ox) * k; c.oy += (a.oy - c.oy) * k; c.ty += (a.ty - c.ty) * k; c.fov += (a.fov - c.fov) * k;
    c.az += Math.atan2(Math.sin(a.az - c.az), Math.cos(a.az - c.az)) * ease(1.9);
    l.mix += ((l.on ? 1 : 0) - l.mix) * ease(5); if (Math.abs((l.on ? 1 : 0) - l.mix) < 0.002) l.mix = l.on ? 1 : 0;
    l.yaw += (l.toYaw - l.yaw) * ease(14); l.pitch += (l.toPitch - l.pitch) * ease(14);
    this.shake = Math.max(0, this.shake - dt * 2.5);
    const still = this.calm || this.state!.shot === 'floor';
    const az = c.az + (still ? 0 : Math.sin(this.clock * 0.22) * (this.state!.shot === 'wide' ? 0.06 : 0.018));
    const jolt = Math.sin(this.clock * 55) * this.shake * 0.03, m = l.mix * l.mix * (3 - 2 * l.mix), cam = this.camera, tall = this.size.h > this.size.w;

    cam.position.set(Math.sin(az) * Math.cos(c.e) * c.d, c.ty + Math.sin(c.e) * c.d + jolt, Math.cos(az) * Math.cos(c.e) * c.d);
    cam.lookAt(0, c.ty, 0);
    let { fov, ox, oy } = c;
    if (m > 0) {
      const breathe = still ? 0 : Math.sin(this.clock * 1.3) * 0.006;
      const eye = new THREE.Vector3(Math.sin(c.az) * SEAT_R, this.room.seatHeight + 1.0 + breathe + jolt, Math.cos(c.az) * SEAT_R);
      cam.position.lerp(eye, m);
      cam.quaternion.slerp(new THREE.Quaternion().setFromEuler(new THREE.Euler(l.pitch, c.az + l.yaw, 0, 'YXZ')), m);
      fov += ((tall ? 80 : 64) - fov) * m;
      ox += (this.rect.x + this.rect.w / 2 - this.size.w / 2 - ox) * m;
      oy += (this.size.h / 2 - (this.rect.y + this.rect.h / 2) - oy) * m;
    }
    cam.fov = fov;
    cam.updateProjectionMatrix();
    // Slide the picture so what matters sits in the middle of the free space.
    cam.projectionMatrix.elements[8] = (-2 * ox) / this.size.w;
    cam.projectionMatrix.elements[9] = (-2 * oy) / this.size.h;
    cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert();
    cam.updateMatrixWorld();
    this.showSides(m > 0.6);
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
      let on = true;
      if (kind === 'p') { const who = this.people.get(id); if (!who) continue; who.headTop(v); on = id !== this.state!.meId || this.look.mix < 0.4; }
      else if (kind === 's') v.copy(this.place(Number(id))).setY(this.room.seatHeight + 0.42);
      else if (kind === 'c' && this.state!.floor) { const l = landing(Number(id), this.state!.floor.total, this.state!.floor.seed); v.set(l.x, this.room.tableHeight, l.z); }
      else continue;
      if (this.look.mix > 0.01) on &&= v.clone().applyMatrix4(this.camera.matrixWorldInverse).z < -0.2; // not behind me
      el.style.visibility = on ? '' : 'hidden';
      v.project(this.camera);
      let x = (v.x + 1) / 2 * this.size.w;
      if (kind !== 'c' && this.look.mix < 0.5) { const half = el.offsetWidth / 2 + 4; x = Math.max(half, Math.min(this.size.w - half, x)); } // keep names on the screen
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
      p.showBody(p.id !== this.state.meId || this.look.mix < 0.35);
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
      else if (this.shadows) this.shadows = this.key.castShadow = this.sun.castShadow = false;
    }
  };

  dispose() {
    cancelAnimationFrame(this.frame);
    this.people.forEach((p) => p.dispose()); this.leaving.forEach((p) => p.dispose());
    this.bounce?.dispose();
    this.renderer.dispose();
  }
}

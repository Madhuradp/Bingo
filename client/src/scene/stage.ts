import * as THREE from 'three';
import type { Photo, RoomId, Treat } from '../../../shared/types.ts';
import { PHOTO_H, PHOTO_W, framePhoto, lineUp } from '../photo.ts';
import { Person, extra } from './people.ts';
import { BUILDERS } from './rooms/index.ts';
import { ROWS, photoWall } from './rooms/extras.ts';
import { SEAT_R, seatSpot, type BuiltRoom } from './rooms/common.ts';
import { REACH, rng, roundedBox, sideOf, type Side } from './kit.ts';
import { TABLE } from './table.ts';

export type Shot = 'wide' | 'seat' | 'floor';
export interface SceneState {
  room: RoomId;
  shot: Shot;
  /** My chair, or null when I'm only looking in. The view is always from there. */
  mySeat: number | null;
  meId: string;
  /** Not in the middle of my own round, so there's time to walk to the photos. */
  canVisit: boolean;
  people: { id: string; seat: number; mascot: string; wear: string; cards: number; tapped: number; cheer: boolean }[];
  activeId: string | null;
  floor: { total: number; seed: string; taken: { i: number; by: string }[] } | null;
}
export interface Rect { x: number; y: number; w: number; h: number }

/** How finely to draw. Each device finds out what it can manage and remembers it. */
export interface Tuning { quality: number; shadows: boolean }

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
  private look = { on: false, mix: 0, yaw: 0, pitch: -0.25, toYaw: 0, toPitch: -0.25, zoom: 1, toZoom: 1 };
  onLook: ((on: boolean) => void) | undefined;
  /** Visiting the photos: `at` is which one, or null for the whole wall. */
  private visit = { on: false, at: null as number | null, mix: 0, pos: new THREE.Vector3(), turn: new THREE.Quaternion(), fov: 60, ready: false };
  onVisit: ((at: number | null | false) => void) | undefined;
  private wall: THREE.Group | null = null;
  private frames: { round: number; object: THREE.Group }[] = [];
  private flash = new THREE.DirectionalLight('#fffaf0', 0);
  private flashT = 0;
  private hover = { x: 0, y: 0, toX: 0, toY: 0 };
  private anchors = new Map<string, HTMLElement>();
  private clock = 0; private last = 0; private frame = 0; private slow = 0; private drawn = 0;
  private touch = matchMedia('(pointer: coarse)').matches;
  private quality = Math.min(devicePixelRatio || 1, this.touch ? 1.5 : 2);
  /** Until this moment, draw as smoothly as possible. After it, a phone may draw half as often to stay cool. */
  private awake = 0;
  onTuned: ((t: Tuning) => void) | undefined;
  /** Fires when a place is ready to be seen. */
  onReady: (() => void) | undefined;
  private ready = false;
  /** Done when the newest place is ready. */
  settled: Promise<void> = Promise.resolve();
  private calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  private shake = 0;
  private shadows = true;
  running = true;

  constructor(private canvas: HTMLCanvasElement, tuned?: Partial<Tuning>) {
    if (tuned?.quality) this.quality = Math.min(this.quality, Math.max(0.75, tuned.quality));
    if (tuned?.shadows === false) this.shadows = false;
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
    this.scene.add(this.flash, this.flash.target, this.roomGroup, this.key, this.key.target, this.sun, this.sky);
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
    this.camera.aspect = w / h;
    const has = this.renderer.getSize(new THREE.Vector2());
    if (has.x === w && has.y === h && this.renderer.getPixelRatio() === this.quality) return;
    this.renderer.setPixelRatio(this.quality);
    this.renderer.setSize(w, h, false);
    // A new size wipes the picture. Put it back at once, or the place blinks.
    if (this.ready && this.state) { this.moveCamera(0); this.renderer.render(this.scene, this.camera); }
  }
  /** The part of the screen not covered by panels. The view is framed to fit inside it. */
  frameIn(rect: Rect) { this.rect = rect; }

  // ---- looking around ----

  private listen() {
    const c = this.canvas, down = new Map<number, { x: number; y: number }>();
    for (const type of ['pointerdown', 'pointermove', 'wheel'] as const) c.addEventListener(type, () => this.stir(), { passive: true });
    let moved = false, spread = 0;
    const gap = () => { const [a, b] = [...down.values()]; return Math.hypot(a.x - b.x, a.y - b.y); };
    c.addEventListener('pointerdown', (e) => { if (!down.size) moved = false; down.set(e.pointerId, { x: e.clientX, y: e.clientY }); c.setPointerCapture(e.pointerId); if (down.size === 2) spread = gap(); });
    c.addEventListener('pointermove', (e) => {
      const was = down.get(e.pointerId);
      if (!was || this.state?.shot === 'floor' || this.visit.on) return;
      const dx = e.clientX - was.x, dy = e.clientY - was.y;
      if (!moved && Math.hypot(dx, dy) < 7) return;
      down.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (!moved) { moved = true; this.lookAround(true); return; }
      if (down.size === 2) { const now = gap(); this.zoom(now / Math.max(20, spread)); spread = now; return; } // pinch to look closer
      const k = 2.4 / Math.min(900, this.size.h) / this.look.zoom;
      this.turn(dx * k, dy * k);
    });
    const up = (e: PointerEvent) => { if (down.delete(e.pointerId) && !moved && e.type === 'pointerup') this.tapAt(e.clientX, e.clientY); };
    c.addEventListener('pointerup', up); c.addEventListener('pointercancel', up);
    c.addEventListener('wheel', (e) => {
      if (this.state?.shot === 'floor' || this.visit.on || Math.abs(e.deltaY) < 4) return;
      if (!this.look.on) { if (e.deltaY < 0) this.lookAround(true); return; }
      if (e.deltaY > 0 && this.look.toZoom <= 1) this.lookAround(false); else this.zoom(Math.exp(-e.deltaY * 0.0016));
    }, { passive: true });
    // With a mouse, the view leans a little towards the pointer. Near and far things slide past each other.
    addEventListener('pointermove', this.lean, { passive: true });
  }
  private lean = (e: PointerEvent) => { if (e.pointerType === 'mouse') { this.hover.toX = (e.clientX / innerWidth) * 2 - 1; this.hover.toY = (e.clientY / innerHeight) * 2 - 1; } };
  private zoom(by: number) { this.look.toZoom = Math.max(1, Math.min(2.8, this.look.toZoom * by)); }
  /** Tapping a photo goes to it. */
  private tapAt(x: number, y: number) {
    if (!this.frames.length || !this.canVisit || !(this.visit.on || this.look.mix > 0.5)) return;
    const ray = new THREE.Raycaster();
    ray.setFromCamera(new THREE.Vector2((x / this.size.w) * 2 - 1, 1 - (y / this.size.h) * 2), this.camera);
    const hit = ray.intersectObjects(this.frames.map((f) => f.object), true)[0];
    const frame = hit && this.frames.find((f) => f.object === hit.object.parent);
    if (frame) this.goToPhoto(frame.round); else if (this.visit.on && this.visit.at !== null) this.goToPhoto(null);
  }
  canVisit = false;
  /** Walk up to the photo wall (null), to one photo (its round), or leave (false). */
  goToPhoto(at: number | null | false) {
    const v = this.visit;
    if (at !== false && !this.canVisit) return;
    v.on = at !== false; if (at !== false) v.at = at;
    this.onVisit?.(at);
  }
  /** Turn my head, in radians. */
  turn(yaw: number, pitch: number) {
    this.look.toYaw += yaw;
    this.look.toPitch = Math.max(-1.15, Math.min(1.2, this.look.toPitch + pitch));
  }
  lookAround(on: boolean) {
    if (on === this.look.on || (on && this.state?.shot === 'floor')) return;
    if (on) Object.assign(this.look, { yaw: 0, pitch: -0.25, toYaw: 0, toPitch: -0.25, toZoom: 1 });
    this.look.on = on;
    this.onLook?.(on);
  }

  /** Something is about to move. */
  private stir(ms = 1800) { this.awake = Math.max(this.awake, performance.now() + ms); }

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
    this.frames = [];
    this.roomGroup.traverse((o) => {
      const m = o as THREE.Mesh;
      m.geometry?.dispose();
      if (m.material) for (const x of [m.material].flat() as THREE.MeshStandardMaterial[]) { x.map?.dispose(); x.dispose(); }
    });
    this.scene.remove(this.roomGroup);
    this.roomGroup = new THREE.Group();
    this.room = BUILDERS.get(id)!(this.roomGroup);
    this.wall = photoWall(this.roomGroup, id);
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
    this.ready = false;
    this.settled = this.prepare(id).catch((e) => { console.warn(e); this.show(id); }); // without its finest light, but there
  }

  /** Gets a new place ready to draw. The slow part happens in the background where the device can, so typing and tapping never freeze. */
  private async prepare(id: RoomId) {
    const { renderer, scene } = this, compiled = () => Promise.race([renderer.compileAsync(scene, this.camera), new Promise((r) => setTimeout(r, 6000))]);
    await null; // people are added right after the room
    // Photograph the room from the table and let that light everything in it.
    scene.environment = null;
    const usual = renderer.toneMapping, plain = new THREE.WebGLRenderTarget(1, 1);
    renderer.toneMapping = THREE.NoToneMapping; renderer.setRenderTarget(plain);
    const first = compiled();
    renderer.setRenderTarget(null); renderer.toneMapping = usual;
    await first; plain.dispose();
    if (this.roomId !== id || this.over) return;
    this.showSides(true);
    const people = [...this.people.values(), ...this.leaving], pmrem = new THREE.PMREMGenerator(renderer);
    this.chits.visible = false; people.forEach((p) => { p.root.visible = false; });
    const next = pmrem.fromScene(scene, 0.05, 0.1, 150, { size: 128, position: new THREE.Vector3(0, 1.7, 0) });
    this.chits.visible = true; people.forEach((p) => { p.root.visible = true; });
    pmrem.dispose(); this.bounce?.dispose(); this.bounce = next;
    scene.environment = next.texture;
    scene.environmentIntensity = this.room.bounce ?? 0.7;
    await compiled();
    this.show(id);
  }
  private show(id: RoomId) {
    if (this.roomId !== id || this.over) return;
    this.drawn = 0; this.slow = 0; this.ready = true; this.stir();
    this.onReady?.();
  }
  private over = false;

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

  // ---- photos ----

  /** Everyone gets up, stands together in front of the table, and the picture is taken. All within one frame, so nobody sees it happen. */
  snap(photo: Photo): HTMLCanvasElement {
    const { people, front } = lineUp(photo), back = people.length - front, cast: Person[] = [];
    const pose = { seatHeight: this.room.seatHeight, tableHeight: this.room.tableHeight, floor: false, reach: SEAT_R };
    people.forEach((p, i) => {
      const inFront = i < front, n = inFront ? front : back, j = inFront ? i : i - front, gap = inFront ? 0.72 : 0.7;
      const who = new Person('', 0, p.mascot, p.wear, new THREE.Vector3(), pose, null), x = (j - (n - 1) / 2) * gap + (back && front % 2 === back % 2 ? (inFront ? -0.18 : 0.18) : 0); // everyone looks through a gap
      who.poseFor(x, inFront ? 3.3 - Math.abs(x) * 0.08 : 2.62, inFront ? 0 : 0.6, -x * 0.13, p.won ? 0 : 1 + ((photo.round * 3 + i * 2) % 5));
      this.scene.add(who.root); cast.push(who);
    });
    const live = [...this.people.values(), ...this.leaving];
    live.forEach((p) => { p.root.visible = false; }); this.chits.visible = false;
    const wide = Math.max(2.5, (Math.max(front, back) - 1) * 0.72 + 1.3), cam = new THREE.PerspectiveCamera(34, PHOTO_W / PHOTO_H, 0.1, 160);
    const hats = Math.max(0, ...people.map((p) => extra(p.wear))), d = Math.max(wide / 2 / (Math.tan(0.2967) * cam.aspect), back ? 3.7 : 3.2) + hats * 2;
    const before = this.camera; this.camera = cam;
    cam.position.set(0.25, 1.45, 3.2 + d); cam.lookAt(0, (back ? 1.04 : 0.8) + hats * 0.55, 3.0); cam.updateMatrixWorld();
    this.showSides(false);
    this.flash.position.set(-1.2, 3.2, 3.2 + d); this.flash.target.position.set(0, 0.9, 3); this.flash.target.updateMatrixWorld(); this.flash.intensity = 1.15;
    this.renderer.setPixelRatio(1); this.renderer.setSize(PHOTO_W, PHOTO_H, false);
    this.renderer.shadowMap.needsUpdate = true;
    this.renderer.render(this.scene, cam);
    const print = framePhoto(this.canvas, photo);
    this.camera = before; this.flash.intensity = 0;
    cast.forEach((p) => p.dispose());
    live.forEach((p) => { p.root.visible = true; }); this.chits.visible = true;
    this.renderer.shadowMap.needsUpdate = true;
    this.resize(this.size.w, this.size.h);
    return print;
  }
  /** The light of the camera going off, for everyone at the table. */
  flashNow() { this.flashT = this.calm ? 0 : 1; this.flash.position.set(0, 3, 6); this.flash.target.position.set(0, 0.5, 0); this.flash.target.updateMatrixWorld(); }

  /** Hang these on the wall, newest last. Only the latest nine fit; the rest can still be browsed. */
  hang(prints: { round: number; canvas: HTMLCanvasElement }[]) {
    if (!this.wall) return;
    for (const f of this.frames) { f.object.removeFromParent(); f.object.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh) { m.geometry.dispose(); const x = m.material as THREE.MeshStandardMaterial; x.map?.dispose(); x.dispose(); } }); }
    const line = !!this.wall.userData.line, r = rng(5);
    this.frames = prints.slice(-9).map(({ round, canvas }, i) => {
      const object = new THREE.Group(), w = 0.62, h = w * 0.85, map = new THREE.CanvasTexture(canvas);
      map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 8;
      const add = (g: THREE.BufferGeometry, m: THREE.MeshStandardMaterialParameters, x: number, y: number, z: number) => { const mesh = new THREE.Mesh(g, new THREE.MeshStandardMaterial(m)); mesh.position.set(x, y, z); object.add(mesh); };
      if (!line) add(roundedBox(w + 0.07, h + 0.07, 0.045, 2, 0.014), { color: ['#6b3f24', '#d9a441', '#3b3f55', '#8a3b32', '#2f6a62'][round % 5], roughness: 0.45, metalness: round % 5 === 1 ? 0.7 : 0 }, 0, 0, 0.02);
      // partly lit by itself, so faces can be made out in dim corners
      add(new THREE.PlaneGeometry(w, h), { map, emissiveMap: map, emissive: '#ffffff', emissiveIntensity: 0.55, color: '#a8a8a8', roughness: 0.5, side: THREE.DoubleSide }, 0, 0, 0.048);
      if (line) for (const x of [-0.24, 0.24]) add(new THREE.BoxGeometry(0.03, 0.085, 0.035), { color: ['#e8574a', '#f2b84b', '#4f9a8a'][round % 3], roughness: 0.6 }, x, h / 2 + 0.005, 0.05);
      object.position.set((i % 3 - 1) * 0.77, ROWS[Math.floor(i / 3)], 0.03); object.rotation.z = (r() - 0.5) * 0.07;
      this.wall!.add(object);
      return { round, object };
    });
    this.wall.updateMatrixWorld(true);
  }
  private photoView(dt: number) {
    const v = this.visit, wall = this.wall!, frame = v.at === null ? null : this.frames.find((f) => f.round === v.at), tall = this.size.h > this.size.w;
    const [w, h] = frame ? [0.78, 0.68] : [2.55, 2.2], fov = tall ? 74 : 52, t = Math.tan((fov * Math.PI) / 360);
    const d = Math.max(h / 2 / (t * (this.rect.h / this.size.h)), w / 2 / (t * (this.size.w / this.size.h) * (this.rect.w / this.size.w)));
    const target = frame ? frame.object.getWorldPosition(new THREE.Vector3()) : wall.localToWorld(new THREE.Vector3(0, 1.88, 0));
    const pos = wall.localToWorld(wall.worldToLocal(target.clone()).add(new THREE.Vector3(0, 0, d))), k = !v.ready || this.calm ? 1 : 1 - Math.exp(-dt * 5);
    v.ready = true;
    v.pos.lerp(pos, k); v.fov += (fov - v.fov) * k;
    wall.getWorldQuaternion(v.turn);
  }

  /** The place in `s` has to be fetched first, with `loadRoom`. */
  update(s: SceneState) {
    this.stir();
    const first = this.state?.meId !== s.meId, moved = this.state?.mySeat !== s.mySeat, newRoom = this.roomId !== s.room;
    this.state = s;
    this.setRoom(s.room);
    if (s.shot === 'floor' || (moved && !first)) this.lookAround(false);
    this.canVisit = s.canVisit; if (!s.canVisit && this.visit.on) this.goToPhoto(false);
    const pose = { seatHeight: this.room.seatHeight, tableHeight: this.room.tableHeight, floor: this.room.floor, reach: SEAT_R, served: TABLE[s.room] };
    const here = new Set(s.people.map((p) => p.id));
    for (const [id, p] of this.people) if (!here.has(id)) {
      this.people.delete(id);
      p.exit(this.route(this.place(p.seat)).reverse());
      this.leaving.push(p);
    }
    for (const p of s.people) {
      let who = this.people.get(p.id), changed = false;
      if (who && (who.mascot !== p.mascot || who.wear !== p.wear)) { who.dispose(); who = undefined; changed = true; }
      if (!who) {
        const spot = this.place(p.seat);
        const walk = !first && !newRoom && !this.calm && !changed; // whoever was here before me is already sitting
        who = new Person(p.id, p.seat, p.mascot, p.wear, spot, pose, walk ? this.route(spot) : null);
        if (changed && !this.calm) who.dressed();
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
  /** Someone has a sip of their drink, or a bite from the nearest plate. */
  treat(id: string, kind: Treat) { this.people.get(id)?.have(kind); this.stir(2600); }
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
      const who = s.people.find((q) => q.seat === i), taken = !!who, hat = who ? extra(who.wear) : 0;
      if (!everyone && (!taken || i === s.mySeat)) continue; // my own back can slip off the bottom
      const wide = i === 0 ? 1 : 1.14;
      out.push(p.clone().multiplyScalar(wide).setY(this.room.seatHeight + (everyone ? 1.25 : 1.42) + hat), p.clone().multiplyScalar(wide).setY(0.3));
    }
    for (let i = 0; i < 8; i++) out.push(new THREE.Vector3(Math.sin(i * 0.785) * 1.32, y, Math.cos(i * 0.785) * 1.32));
    return out;
  }

  /** Find the closest camera position where everything that matters fits in the free part of the screen. */
  private aim() {
    const s = this.state!, tall = this.size.h > this.size.w;
    const e = s.shot === 'floor' ? 1.18 : s.shot === 'wide' ? (tall ? 0.42 : 0.38) : tall ? 0.6 : 0.53;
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
    l.zoom += (l.toZoom - l.zoom) * ease(9);
    const h = this.hover; h.x += (h.toX - h.x) * ease(3); h.y += (h.toY - h.y) * ease(3);
    l.yaw += (l.toYaw - l.yaw) * ease(14); l.pitch += (l.toPitch - l.pitch) * ease(14);
    this.shake = Math.max(0, this.shake - dt * 2.5);
    const still = this.calm || this.state!.shot === 'floor';
    const az = c.az + (still ? 0 : Math.sin(this.clock * 0.22) * (this.state!.shot === 'wide' ? 0.06 : 0.018)) + (still ? 0 : h.x * 0.13);
    const lift = still ? 0 : -h.y * 0.05;
    const jolt = Math.sin(this.clock * 55) * this.shake * 0.03, m = l.mix * l.mix * (3 - 2 * l.mix), cam = this.camera, tall = this.size.h > this.size.w;

    cam.position.set(Math.sin(az) * Math.cos(c.e + lift) * c.d, c.ty + Math.sin(c.e + lift) * c.d + jolt, Math.cos(az) * Math.cos(c.e + lift) * c.d);
    cam.lookAt(0, c.ty, 0);
    let { fov, ox, oy } = c;
    if (m > 0) {
      const breathe = still ? 0 : Math.sin(this.clock * 1.3) * 0.006;
      const eye = new THREE.Vector3(Math.sin(c.az) * SEAT_R, this.room.seatHeight + 1.0 + breathe + jolt, Math.cos(c.az) * SEAT_R);
      cam.position.lerp(eye, m);
      cam.quaternion.slerp(new THREE.Quaternion().setFromEuler(new THREE.Euler(l.pitch, c.az + l.yaw, 0, 'YXZ')), m);
      fov += ((tall ? 80 : 64) / l.zoom - fov) * m;
      ox += (this.rect.x + this.rect.w / 2 - this.size.w / 2 - ox) * m;
      oy += (this.size.h / 2 - (this.rect.y + this.rect.h / 2) - oy) * m;
    }
    const v = this.visit;
    if (v.on && v.mix < 0.001) v.ready = false;
    v.mix += ((v.on ? 1 : 0) - v.mix) * ease(3.6); if (Math.abs((v.on ? 1 : 0) - v.mix) < 0.002) v.mix = v.on ? 1 : 0;
    const vm = v.mix * v.mix * (3 - 2 * v.mix);
    if (vm > 0 && this.wall) {
      this.photoView(dt);
      cam.position.lerp(v.pos, vm); cam.quaternion.slerp(v.turn, vm);
      fov += (v.fov - fov) * vm;
      ox += (this.rect.x + this.rect.w / 2 - this.size.w / 2 - ox) * vm; oy += (this.size.h / 2 - (this.rect.y + this.rect.h / 2) - oy) * vm;
    }
    cam.fov = fov;
    cam.updateProjectionMatrix();
    // Slide the picture so what matters sits in the middle of the free space.
    cam.projectionMatrix.elements[8] = (-2 * ox) / this.size.w;
    cam.projectionMatrix.elements[9] = (-2 * oy) / this.size.h;
    cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert();
    cam.updateMatrixWorld();
    this.showSides(m > 0.6 || vm > 0.25);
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
      if (kind === 'p') { const who = this.people.get(id); if (!who) continue; who.headTop(v); if (id === this.state!.meId) { v.y -= extra(who.wear); on = this.look.mix < 0.4; } } // mine must not hide the table
      else if (kind === 's') v.copy(this.place(Number(id))).setY(this.room.seatHeight + 0.42);
      else if (kind === 'c' && this.state!.floor) { const l = landing(Number(id), this.state!.floor.total, this.state!.floor.seed); v.set(l.x, this.room.tableHeight, l.z); }
      else continue;
      if (this.visit.mix > 0.1) on = false;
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
      p.root.visible = this.visit.mix < 0.45;
    }
    this.leaving = this.leaving.filter((p) => { busy = p.update(this.clock, dt, this.calm) || busy; p.showLegs(); if (p.gone) { p.dispose(); return false; } return true; });
    if (this.flashT > 0) { this.flashT = Math.max(0, this.flashT - dt * 2.6); this.flash.intensity = this.flashT ** 2 * 7; }
    if (busy || this.look.on || this.visit.on || this.flashT > 0) this.stir(900);
    this.drawChits(dt);
    this.moveCamera(dt);
    this.moveLabels();
    if (busy || this.drawn < 5 || this.drawn % 12 === 0) this.renderer.shadowMap.needsUpdate = true;
    this.drawn++;
    this.renderer.render(this.scene, this.camera);
  }

  private loop = (now: number) => {
    this.frame = requestAnimationFrame(this.loop);
    if (!this.running || !this.ready || document.hidden) { this.last = now; return; }
    const gap = now - this.last, pace = this.touch && now > this.awake ? 30 : 14;
    if (gap < pace) return;
    this.last = now;
    this.step(Math.min(0.05, gap / 1000));
    // On a slow device, draw fewer pixels, then drop shadows.
    this.slow = this.slow * 0.96 + (gap > pace + 20 ? 1 : 0) * 0.04;
    if (this.drawn > 60 && this.slow > 0.6) {
      this.slow = 0; this.drawn = 6;
      if (this.quality > 0.8) { this.quality = Math.max(0.75, this.quality * 0.75); this.resize(this.size.w, this.size.h); }
      else if (this.shadows) this.shadows = this.key.castShadow = this.sun.castShadow = false;
      this.onTuned?.({ quality: this.quality, shadows: this.shadows });
    }
  };

  dispose() {
    this.over = true;
    cancelAnimationFrame(this.frame); removeEventListener('pointermove', this.lean);
    this.people.forEach((p) => p.dispose()); this.leaving.forEach((p) => p.dispose());
    this.bounce?.dispose();
    this.renderer.dispose();
  }
}

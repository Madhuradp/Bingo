import * as THREE from 'three';
import type { PlayCard } from '../../../shared/cards.ts';
import type { Photo, RoomId, Treat } from '../../../shared/types.ts';
import { PHOTO_H, PHOTO_W, framePhoto, lineUp } from '../photo.ts';
import { CardTable, type CardState } from './cards.ts';
import { Person, extra } from './people.ts';
import { loadRoom } from './rooms/index.ts';
import { SEAT_R, seatSpot } from './rooms/common.ts';
import { CLOCK, GLASS, rng } from './kit.ts';
import { Look, type Finish, type Focus } from './look.ts';
import { TABLE } from './table.ts';
import { CHITS, Venue } from './venue.ts';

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
  /** Last Card. `deal`: the cards are just being handed out. */
  cards: (CardState & { deal: boolean }) | null;
}
export interface Rect { x: number; y: number; w: number; h: number }

/** How finely to draw. Each device finds out what it can manage and remembers it. */
export interface Tuning { quality: number; shadows: boolean; finish: Finish }

const TOSS = 0.75;

/** Where chit `i` of `n` lands: evenly spread, slightly untidy. */
function landing(i: number, n: number, seed: string) {
  let h = 0; for (const c of seed) h = (h * 31 + c.charCodeAt(0)) | 0;
  const r = rng(h + i * 977), a = i * 2.39996 + (h % 7), d = 0.97 * Math.sqrt((i + 0.6) / n);
  return { x: Math.sin(a) * d + (r() - 0.5) * 0.05, z: Math.cos(a) * d + (r() - 0.5) * 0.05, turn: r() * 6.3, delay: r() * 0.35 };
}

export class Stage {
  private renderer: THREE.WebGLRenderer;
  private camera = new THREE.PerspectiveCamera(45, 1, 0.08, 160);
  /** The place on the screen. */
  private here: Venue | null = null;
  /** The place we're going to. It is put up out of sight while everything goes on here, so nobody ever waits for it. */
  private next: Venue | null = null;
  /** A place we've left, put up again only to take a photo that belongs there. */
  private studio: Venue | null = null;
  private get room() { return this.here!.room; }
  private get people() { return this.here!.people; }
  private get frames() { return this.here!.frames; }
  private flights: { from: THREE.Vector3; to: THREE.Vector3; t: number }[] = [];
  private grabbed = new Map<number, { by: string; t: number }>();
  private floorSeed = ''; private floorT = 0;
  private state: SceneState | null = null;
  private rect: Rect = { x: 0, y: 0, w: 1, h: 1 };
  private close = false;
  private size = { w: 1, h: 1 };
  private cam = { d: 12, e: 0.4, az: 0, ox: 0, oy: 0, ty: 0.6, fov: 46, ready: false };
  /** Looking around from my chair: `mix` slides from the table view (0) to my own eyes (1). */
  private look = { on: false, mix: 0, yaw: 0, pitch: -0.25, toYaw: 0, toPitch: -0.25, zoom: 1, toZoom: 1 };
  onLook: ((on: boolean) => void) | undefined;
  /** Someone tapped the pack. */
  onPack: (() => void) | undefined;
  /** Visiting the photos: `at` is which one, or null for the whole wall. */
  private visit = { on: false, at: null as number | null, mix: 0, pos: new THREE.Vector3(), turn: new THREE.Quaternion(), fov: 60, ready: false };
  onVisit: ((at: number | null | false) => void) | undefined;
  private flashT = 0;
  /** The group photos so far, as they hang on the wall. They come along to every place. */
  private pictures = new Map<HTMLCanvasElement, { round: number; map: THREE.Texture }>();
  private hover = { x: 0, y: 0, toX: 0, toY: 0 };
  private anchors = new Map<string, HTMLElement>();
  /** How far each name is lifted to stay clear of another. */
  private lifts = new Map<string, number>();
  private clock = 0; private last = 0; private frame = 0; private slow = 0; private since = 0; private drawn = 0;
  private touch = matchMedia('(pointer: coarse)').matches;
  private quality = Math.min(devicePixelRatio || 1, this.touch ? 1.5 : 2);
  /** Until this moment, draw as smoothly as possible. After it, a phone may draw half as often to stay cool. */
  private awake = 0;
  onTuned: ((t: Tuning) => void) | undefined;
  /** Fires when a place is ready to be seen. */
  onReady: (() => void) | undefined;
  /** False only until the first place can be seen. */
  private ready = false;
  /** Done when the newest place is ready. */
  settled: Promise<void> = Promise.resolve();
  private calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  private shake = 0;
  private shadows = true;
  /** Glow, soft distance and colour mood. The first thing to go when a device is slow. */
  private finish: Finish = this.touch ? 1 : 2;
  private lens: Look;
  running = true;

  constructor(private canvas: HTMLCanvasElement, tuned?: Partial<Tuning>) {
    if (tuned?.quality) this.quality = Math.min(this.quality, Math.max(0.75, tuned.quality));
    if (tuned?.shadows === false) this.shadows = false;
    this.finish = Math.min(this.finish, tuned?.finish ?? (this.shadows && (tuned?.quality ?? 1) >= 0.9 ? 2 : 0)) as Finish; // one that struggled before
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.shadowMap.autoUpdate = false;
    this.renderer.toneMapping = THREE.NeutralToneMapping;
    this.lens = new Look(this.renderer); if (!this.lens.able) this.finish = 0;
    GLASS.fine = this.finish > 1; this.renderer.transmissionResolutionScale = 0.6; this.renderer.info.autoReset = false;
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
    if (this.ready && this.state) { this.moveCamera(0); this.draw(); }
  }
  /** The part of the screen not covered by panels. The view is framed to fit inside it. `close`: little room, so come as near as everyone at the table allows. */
  frameIn(rect: Rect, close = false) { this.rect = rect; this.close = close; }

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
    const ray = new THREE.Raycaster(), { here } = this;
    ray.setFromCamera(new THREE.Vector2((x / this.size.w) * 2 - 1, 1 - (y / this.size.h) * 2), this.camera);
    if (here?.cards && this.state?.cards && !this.visit.on && ray.intersectObject(here.cards.deck).length) return this.onPack?.();
    if (!here?.frames.length || !this.canVisit || !(this.visit.on || this.look.mix > 0.5)) return;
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
  private route(venue: Venue, spot: THREE.Vector3) {
    const pts = venue.room.door.map(([x, z]) => new THREE.Vector3(x, 0, z)), last = pts.at(-1)!;
    return [...pts, ...this.arc(Math.atan2(last.x, last.z), Math.atan2(spot.x, spot.z))];
  }

  // ---- places ----

  private goTo(id: RoomId) {
    if ((this.next ?? this.here)?.id === id) return;
    this.next?.dispose(); this.next = null;
    if (this.here?.id === id) return; // we're staying after all
    const venue = new Venue(id, this.shadows);
    if (this.ready) this.next = venue; else { this.here?.dispose(); this.here = venue; } // nothing to look at yet
    venue.hang([...this.pictures.values()]);
    this.seat(venue, true);
    this.settled = venue.prepare(this.renderer, this.camera, () => this.lens.target(this.finish)).catch((e) => console.warn(e)) // without its finest light, but there
      .then(() => this.arrive(venue));
  }
  private arrive(venue: Venue) {
    if (this.over || venue.over) return;
    if (venue === this.next) {
      const old = this.here!;
      this.lastLook();
      this.here = venue; this.next = null;
      this.flights = []; this.visit.ready = false;
      this.seat(venue, true); // whoever came, left or moved in the meantime
      old.dispose();
    }
    this.drawn = 0; this.slow = 0; this.since = 0; this.ready = true; this.stir();
    this.onReady?.();
  }
  /** What the old place looked like, laid over the new one. It fades by itself, so one place turns into the other. */
  private lastLook() {
    if (this.calm || document.hidden || this.size.w < 2) return;
    this.draw(); // the picture can only be copied right after it was drawn
    const { canvas } = this, look = Object.assign(document.createElement('canvas'), { width: canvas.width, height: canvas.height, className: 'last' });
    look.getContext('2d')!.drawImage(canvas, 0, 0);
    canvas.after(look);
    setTimeout(() => look.remove(), 1000);
  }
  private draw() {
    const { here } = this, mix = Math.max(this.look.mix, this.visit.mix), d = this.cam.d, flat = this.state!.shot === 'floor';
    this.renderer.info.reset();
    // Everyone at the table is sharp. What is well behind them goes soft, less so for someone who is looking around.
    const focus: Focus = { from: d - 3.1, to: d + 2.5, range: 9, amount: flat ? 0 : (1 - mix) * (this.state!.shot === 'wide' ? 0.8 : 1) };
    this.lens.render(here!.scene, this.camera, this.finish, here!.exposure, here!.grade, focus);
  }
  private over = false;

  // ---- photos ----

  /** The group photo, taken in the place it belongs to. If we have moved on since, that place is put up again out of sight. */
  async snap(photo: Photo): Promise<HTMLCanvasElement> {
    const still = () => { if (this.over) throw new Error('The 3D view is gone'); };
    while (this.next && !this.over) await this.settled; // one move at a time: a phone has little room for three places
    still();
    if (this.here!.id === photo.room) return this.take(this.here!, photo);
    if (this.studio?.id !== photo.room) {
      this.rest();
      await loadRoom(photo.room);
      still();
      this.studio = new Venue(photo.room, this.shadows);
      this.studio.leaving = this.pose(this.studio, photo); // people have to be there while it's made ready, or they'd be slow to draw. They are in none of the photos.
      await this.studio.prepare(this.renderer, this.camera, () => this.lens.target(this.finish));
      still();
    }
    return this.take(this.studio, photo);
  }
  /** No more photos to take in other places. */
  rest() { this.studio?.dispose(); this.studio = null; }

  /** Everyone gets up and stands together in front of the table. */
  private pose(venue: Venue, photo: Photo) {
    const { people, front } = lineUp(photo), back = people.length - front;
    const pose = { seatHeight: venue.room.seatHeight, tableHeight: venue.room.tableHeight, floor: false, reach: SEAT_R };
    return people.map((p, i) => {
      const inFront = i < front, n = inFront ? front : back, j = inFront ? i : i - front, gap = inFront ? 0.72 : 0.7;
      const who = new Person('', 0, p.mascot, p.wear, new THREE.Vector3(), pose, null), x = (j - (n - 1) / 2) * gap + (back && front % 2 === back % 2 ? (inFront ? -0.18 : 0.18) : 0); // everyone looks through a gap
      who.poseFor(x, inFront ? 3.3 - Math.abs(x) * 0.08 : 2.62, inFront ? 0 : 0.6, -x * 0.13, p.won ? 0 : 1 + ((photo.round * 3 + i * 2) % 5));
      venue.scene.add(who.root);
      return who;
    });
  }
  /** All within one frame, so nobody sees it happen. */
  private take(venue: Venue, photo: Photo): HTMLCanvasElement {
    const { people, front } = lineUp(photo), back = people.length - front, cast = this.pose(venue, photo), { flash } = venue;
    const live = [...venue.people.values(), ...venue.leaving];
    const { cards } = venue, table = !!this.state?.cards;
    live.forEach((p) => { p.root.visible = false; }); venue.chits.visible = false; cards?.show(false);
    const wide = Math.max(2.5, (Math.max(front, back) - 1) * 0.72 + 1.3), cam = new THREE.PerspectiveCamera(34, PHOTO_W / PHOTO_H, 0.1, 160);
    const hats = Math.max(0, ...people.map((p) => extra(p.wear))), d = Math.max(wide / 2 / (Math.tan(0.2967) * cam.aspect), back ? 3.7 : 3.2) + hats * 2;
    cam.position.set(0.25, 1.45, 3.2 + d); cam.lookAt(0, (back ? 1.04 : 0.8) + hats * 0.55, 3.0); cam.updateMatrixWorld();
    venue.showSides(cam.position);
    if (venue !== this.here) venue.room.tick?.(3 + photo.round, 0); // so the snow is falling there too
    flash.position.set(-1.2, 3.2, 3.2 + d); flash.target.position.set(0, 0.9, 3); flash.target.updateMatrixWorld(); flash.intensity = 1.15;
    this.renderer.setPixelRatio(1); this.renderer.setSize(PHOTO_W, PHOTO_H, false);
    this.renderer.shadowMap.needsUpdate = true;
    // like a portrait: the group is sharp and the place behind them soft
    this.lens.render(venue.scene, cam, this.finish && 2, venue.exposure, venue.grade, { from: d - 1.5, to: d + 1.3, range: 5.5, amount: 1 });
    const print = framePhoto(this.canvas, photo);
    flash.intensity = 0;
    cast.forEach((p) => p.dispose());
    live.forEach((p) => { p.root.visible = true; }); venue.chits.visible = true; if (table) this.lay(venue);
    this.renderer.shadowMap.needsUpdate = true;
    this.resize(this.size.w, this.size.h);
    return print;
  }
  /** The light of the camera going off, for everyone at the table. */
  flashNow() { const { flash } = this.here!; this.flashT = this.calm ? 0 : 1; flash.position.set(0, 3, 6); flash.target.position.set(0, 0.5, 0); flash.target.updateMatrixWorld(); }

  /** These go on the wall, here and in every place we go to. */
  hang(prints: { round: number; canvas: HTMLCanvasElement }[]) {
    const old = this.pictures;
    this.pictures = new Map(prints.slice(-9).map(({ round, canvas }) => {
      const map = old.get(canvas)?.map ?? new THREE.CanvasTexture(canvas);
      map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 8;
      return [canvas, { round, map }];
    }));
    for (const venue of [this.here, this.next]) venue?.hang([...this.pictures.values()]);
    old.forEach(({ map }, canvas) => { if (!this.pictures.has(canvas)) map.dispose(); });
  }
  private photoView(dt: number) {
    const v = this.visit, { wall } = this.here!, frame = v.at === null ? null : this.frames.find((f) => f.round === v.at), tall = this.size.h > this.size.w;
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
    const first = this.state?.meId !== s.meId, moved = this.state?.mySeat !== s.mySeat;
    this.state = s;
    this.goTo(s.room);
    if (s.shot === 'floor' || (moved && !first)) this.lookAround(false);
    this.canVisit = s.canVisit; if (!s.canVisit && this.visit.on) this.goToPhoto(false);
    this.seat(this.here!, first);
    if (s.floor) {
      if (s.floor.seed !== this.floorSeed) { this.floorSeed = s.floor.seed; this.floorT = 0; this.grabbed.clear(); }
      for (const { i, by } of s.floor.taken) if (!this.grabbed.has(i)) this.grabbed.set(i, { by, t: 0 });
    } else { this.floorSeed = ''; this.grabbed.clear(); }
  }
  /** Everyone to their chairs in this place. `already`: they are sitting there, so nobody walks in. */
  private seat(venue: Venue, already: boolean) {
    const s = this.state!, { room, people } = venue;
    const pose = { seatHeight: room.seatHeight, tableHeight: room.tableHeight, floor: room.floor, reach: SEAT_R, served: TABLE[venue.id] };
    const here = new Set(s.people.map((p) => p.id));
    for (const [id, p] of people) if (!here.has(id)) {
      people.delete(id);
      p.exit(this.route(venue, this.place(p.seat)).reverse());
      venue.leaving.push(p);
    }
    for (const p of s.people) {
      let who = people.get(p.id), changed = false;
      if (who && (who.mascot !== p.mascot || who.wear !== p.wear)) { who.dispose(); who = undefined; changed = true; }
      if (!who) {
        const spot = this.place(p.seat);
        const walk = !already && !this.calm && !changed;
        who = new Person(p.id, p.seat, p.mascot, p.wear, spot, pose, walk ? this.route(venue, spot) : null);
        if (changed && !this.calm) who.dressed();
        venue.scene.add(who.root);
        people.set(p.id, who);
      } else if (who.seat !== p.seat) {
        const spot = this.place(p.seat), from = who.root.position;
        who.moveTo(p.seat, spot, this.arc(Math.atan2(from.x, from.z), Math.atan2(spot.x, spot.z)));
      }
      who.tapped = p.tapped >= 0; who.tapSlot = Math.max(0, p.tapped); who.cheering = p.cheer; who.active = p.id === s.activeId;
    }
    const active = s.activeId ? people.get(s.activeId) : null;
    for (const [id, who] of people) who.lookAt = active && id !== s.activeId ? active.headTop(new THREE.Vector3()) : null;
    this.lay(venue);
  }
  /** The cards on the table, when that's what is played. */
  private lay(venue: Venue) {
    const s = this.state!;
    if (!s.cards) return venue.cards?.show(false);
    venue.cards ??= new CardTable(venue.scene, venue.room.tableHeight, (n) => this.place(n), this.calm);
    venue.cards.update(s.cards, s.meId, s.mySeat ?? 0, s.people, s.cards.deal);
  }
  playCard(id: string, card: PlayCard) { const who = this.here?.people.get(id); who?.push(); if (!document.hidden) this.here?.cards?.play(id, card); if (card.kind === 'wild4') this.thump(); this.stir(2200); }
  drawCards(id: string, count: number) { if (!document.hidden) this.here?.cards?.draw(id, count); this.stir(2200); }
  swapCards(a: string, b: string | null) { if (!document.hidden) this.here?.cards?.swap(a, b); this.stir(2200); }

  /** A chit slides across the table. */
  pass(from: string, to: string) {
    const a = this.here?.people.get(from), b = this.here?.people.get(to);
    if (!a || !b || document.hidden) return;
    a.push();
    this.flights.push({ from: this.pile(a.seat, 0), to: this.pile(b.seat, 0), t: 0 });
  }
  /** Someone has a sip of their drink, or a bite from the nearest plate. */
  treat(id: string, kind: Treat) { this.here?.people.get(id)?.have(kind); this.stir(2600); }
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
    const everyone = s.shot === 'wide', cards = !everyone && !!s.cards; // cards have to be read, so a little closer
    for (let i = 0; i < 8; i++) {
      const p = this.place(i);
      const who = s.people.find((q) => q.seat === i), taken = !!who, hat = who ? extra(who.wear) : 0;
      if (!everyone && (!taken || i === s.mySeat)) continue; // my own back can slip off the bottom
      const wide = i === 0 ? 1 : cards ? 1.02 : 1.14;
      out.push(p.clone().multiplyScalar(wide).setY(this.room.seatHeight + (everyone ? 1.25 : 1.42) + hat), p.clone().multiplyScalar(wide).setY(0.3));
    }
    const edge = cards ? 1.1 : 1.32;
    for (let i = 0; i < 8; i++) out.push(new THREE.Vector3(Math.sin(i * 0.785) * edge, y, Math.cos(i * 0.785) * edge));
    return out;
  }

  /** Find the closest camera position where everything that matters fits in the free part of the screen. */
  private aim() {
    const s = this.state!, tall = this.size.h > this.size.w;
    const e = s.shot === 'floor' ? 1.18 : s.shot === 'wide' ? (tall ? 0.42 : 0.38) : s.cards ? (tall ? 0.78 : 0.64) : tall ? 0.6 : 0.53;
    const fov = tall ? 58 : 48, f = this.size.h / 2 / Math.tan((fov * Math.PI) / 360);
    const az = -((s.mySeat ?? 0) * Math.PI) / 4;
    const target = new THREE.Vector3(0, s.shot === 'floor' ? this.room.tableHeight : 0.6, 0);
    const back = new THREE.Vector3(0, Math.sin(e), Math.cos(e)), up = new THREE.Vector3(0, Math.cos(e), -Math.sin(e)), Y = new THREE.Vector3(0, 1, 0);
    const pts = this.points().map((p) => p.applyAxisAngle(Y, -az).sub(target));
    if (s.shot === 'wide' && !this.close) pts.push(...[[0, 3.3, -4.3], [-3.4, 1, -3.6], [3.4, 1, -3.6]].map(([x, y, z]) => new THREE.Vector3(x, y, z).sub(target)));
    const rect = s.cards && this.close ? { ...this.rect, y: this.rect.y + 24, h: this.rect.h - 24 } : this.rect; // room for the names above the heads
    const box = (d: number) => {
      let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
      for (const p of pts) { const z = d - p.dot(back); if (z < 0.3) return null; const x = (p.x / z) * f, y = (p.dot(up) / z) * f; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
      return { x0, x1, y0, y1 };
    };
    let lo = 2, hi = 40;
    for (let i = 0; i < 22; i++) { const d = (lo + hi) / 2, b = box(d); if (b && b.x1 - b.x0 < rect.w && b.y1 - b.y0 < rect.h) hi = d; else lo = d; }
    const b = box(hi)!;
    return { d: hi, e, az, fov, ox: rect.x + rect.w / 2 - this.size.w / 2 - (b.x0 + b.x1) / 2, oy: this.size.h / 2 - (rect.y + rect.h / 2) - (b.y0 + b.y1) / 2, ty: target.y };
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
    if (vm > 0) {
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
    this.here!.showSides(m > 0.6 || vm > 0.25 ? null : cam.position);
  }

  private drawChits(dt: number) {
    const s = this.state!, { chits } = this.here!, y = this.room.tableHeight + 0.012;
    let n = 0;
    const base = new THREE.Matrix4(), top = new THREE.Matrix4(), q = new THREE.Quaternion(), one = new THREE.Vector3(1, 1, 1);
    const lid = new THREE.Matrix4().makeTranslation(0, 0.014, 0).multiply(new THREE.Matrix4().makeRotationZ(0.1));
    const put = (p: THREE.Vector3, turn: number, tumble = 0, size = 1) => {
      if (n >= CHITS) return;
      q.setFromEuler(new THREE.Euler(tumble, turn, tumble * 0.7, 'YXZ'));
      base.compose(p, q, one.setScalar(size)); chits.setMatrixAt(n * 2, base); chits.setMatrixAt(n * 2 + 1, top.multiplyMatrices(base, lid)); n++;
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
    if (!s.cards) for (const p of s.people) for (let i = 0; i < p.cards; i++) { const who = this.people.get(p.id); if (who?.settled) put(this.pile(p.seat, i), Math.atan2(this.place(p.seat).x, this.place(p.seat).z) + (i - 1.5) * 0.17); }
    this.flights = this.flights.filter((f) => {
      f.t += dt * 2.4; if (f.t >= 1) return false;
      const e = f.t * f.t * (3 - 2 * f.t), p = f.from.clone().lerp(f.to, e); p.y += Math.sin(e * Math.PI) * 0.28; put(p, e * 7, Math.sin(e * Math.PI) * 0.7, 1.35); return true;
    });
    chits.count = n * 2; chits.instanceMatrix.needsUpdate = true;
  }

  private moveLabels(dt: number) {
    const v = new THREE.Vector3(), names: { id: string; el: HTMLElement; x: number; y: number; w: number; h: number }[] = [], chairs: { el: HTMLElement; x: number; y: number }[] = [];
    const put = (el: HTMLElement, x: number, y: number, up: number) => { el.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) translate(-50%, ${-up}%)`; };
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
      if (kind !== 'c' && this.look.mix < 0.5) { const half = el.offsetWidth / 2 + 4, edge = this.close ? this.rect.x + this.rect.w + 8 : this.size.w; x = Math.max(half, Math.min(edge - half, x)); } // keep names on the screen
      const y = (1 - v.y) / 2 * this.size.h;
      if (kind === 'p' && on) names.push({ id, el, x, y, w: el.offsetWidth, h: el.offsetHeight }); else if (kind === 's' && on && this.close) chairs.push({ el, x, y }); else put(el, x, y, kind === 'p' ? 100 : 50);
    }
    // The names of neighbours can land on top of each other. Then the higher one goes up, just enough to read both.
    names.sort((a, b) => b.y - a.y).forEach((a, i) => {
      const y = a.y;
      for (const b of names.slice(0, i)) if (Math.abs(a.x - b.x) < (a.w + b.w) / 2 && a.y > b.y - b.h - 2 && a.y - a.h < b.y) a.y = b.y - b.h - 2;
      const to = y - a.y, was = this.lifts.get(a.id) ?? to, lift = this.calm ? to : was + (to - was) * (1 - Math.exp(-dt * 7));
      this.lifts.set(a.id, lift);
      put(a.el, a.x, y - lift, 100);
    });
    // A small ring on an empty chair moves out from under a name.
    for (const c of chairs) {
      const r = c.el.offsetHeight / 2, over = names.find((a) => Math.abs(a.x - c.x) < a.w / 2 + r && c.y + r > a.y - a.h && c.y - r < a.y);
      put(c.el, c.x, over ? over.y + r + 1 : c.y, 50);
    }
  }

  /** Advance and draw one frame. `real`: the time that truly went by. What flies keeps to it, so on a slow phone it skips ahead and never hangs in the air. */
  step(dt: number, real = dt) {
    const { here } = this;
    if (!this.state || !here || this.size.w < 2) return;
    this.clock += dt; CLOCK.value = this.calm ? Math.min(1, this.clock) : this.clock;
    if (!this.calm || this.clock < 1) this.room.tick?.(this.clock, dt);
    let busy = this.flights.length > 0 || (!!this.state.floor && this.floorT < 1.4);
    for (const p of this.people.values()) {
      busy = p.update(this.clock, dt, this.calm) || busy;
      p.showLegs();
      p.showBody(p.id !== this.state.meId || this.look.mix < 0.35);
      p.root.visible = this.visit.mix < 0.45;
    }
    here.leaving = here.leaving.filter((p) => { busy = p.update(this.clock, dt, this.calm) || busy; p.showLegs(); if (p.gone) { p.dispose(); return false; } return true; });
    if (this.flashT > 0) { this.flashT = Math.max(0, this.flashT - dt * 2.6); here.flash.intensity = this.flashT ** 2 * 7; }
    if (busy || this.look.on || this.visit.on || this.flashT > 0) this.stir(900);
    this.drawChits(real);
    if (here.cards) { here.cards.step(dt, real, this.clock, (id) => !!this.people.get(id)?.settled); busy ||= here.cards.busy; }
    this.moveCamera(dt);
    this.moveLabels(dt);
    if (busy || this.drawn < 5 || this.drawn % 12 === 0) this.renderer.shadowMap.needsUpdate = true;
    this.drawn++;
    this.draw();
  }

  private loop = (now: number) => {
    this.frame = requestAnimationFrame(this.loop);
    if (!this.running || !this.ready || document.hidden) { this.last = now; return; }
    const gap = now - this.last, pace = this.touch && now > this.awake ? 30 : 14;
    if (gap < pace) return;
    this.last = now;
    this.step(Math.min(0.1, gap / 1000), Math.min(1, gap / 1000));
    // On a slow device, finish the picture more simply, then draw fewer pixels, then drop shadows.
    // The slower it is, the sooner: a second or two, not a certain number of pictures.
    const share = Math.min(0.2, (gap / 1000) * 1.2);
    this.slow += ((gap > pace + 20 ? 1 : 0) - this.slow) * share; this.since += Math.min(gap, 250);
    if (this.since > 2000 && this.drawn > 12 && this.slow > 0.6) {
      this.slow = 0; this.since = 0; this.drawn = 6;
      if (this.finish > 1 || (this.finish && this.quality < 1.05)) { this.finish = (this.finish - 1) as Finish; GLASS.fine = false; for (const v of [this.here, this.next]) v?.setGlass(false); }
      else if (this.quality > 0.8) { this.quality = Math.max(0.75, this.quality * 0.75); this.resize(this.size.w, this.size.h); }
      else if (this.shadows) { this.shadows = false; for (const v of [this.here, this.next]) if (v) v.light.castShadow = false; }
      this.onTuned?.({ quality: this.quality, shadows: this.shadows, finish: this.finish });
    }
  };

  dispose() {
    this.over = true;
    cancelAnimationFrame(this.frame); removeEventListener('pointermove', this.lean);
    for (const v of [this.here, this.next, this.studio]) v?.dispose();
    this.pictures.forEach(({ map }) => map.dispose());
    this.lens.dispose(); this.renderer.dispose();
  }
}

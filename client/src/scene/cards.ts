import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Colour, PlayCard } from '../../../shared/cards.ts';
import { CARD_H, CARD_W, INKS, cardCanvas, type Look } from '../cardface.ts';
import { roundedBox } from './kit.ts';

/** What lies on the table in a round of Last Card. */
export interface CardState { top: PlayCard; colour: Colour | null; direction: 1 | -1; deckLeft: number }

const BIG = 0.6, SMALL = 0.21;            // how wide the cards on the stand and in people's hands are
const HOLD = 160, SLOPE = 0.42, FAN = 0.94; // backs at once; how far the stand leans to me; how far from the middle hands are held
const RING = 0.93;                         // the coloured ring on the table
const TALL = CARD_H / CARD_W, V = THREE.Vector3;

/** A card lying flat, face up, 1 wide. Group 0 is the side with the picture, group 1 the other. */
function leaf() {
  const w = 1, h = TALL, r = 0.12, s = new THREE.Shape();
  s.moveTo(-w / 2 + r, -h / 2); s.lineTo(w / 2 - r, -h / 2); s.quadraticCurveTo(w / 2, -h / 2, w / 2, -h / 2 + r); s.lineTo(w / 2, h / 2 - r); s.quadraticCurveTo(w / 2, h / 2, w / 2 - r, h / 2);
  s.lineTo(-w / 2 + r, h / 2); s.quadraticCurveTo(-w / 2, h / 2, -w / 2, h / 2 - r); s.lineTo(-w / 2, -h / 2 + r); s.quadraticCurveTo(-w / 2, -h / 2, -w / 2 + r, -h / 2);
  const front = new THREE.ShapeGeometry(s, 5), p = front.attributes.position, uv = front.attributes.uv;
  for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / w + 0.5, p.getY(i) / h + 0.5);
  front.rotateX(-Math.PI / 2);
  const under = front.clone().rotateZ(Math.PI); under.translate(0, -0.004, 0);
  const both = mergeGeometries([front, under], true); front.dispose(); under.dispose();
  return both;
}

interface Flight { mesh: THREE.Mesh | null; from: THREE.Matrix4; to: () => THREE.Matrix4; t: number; wait: number; time: number; spin: number; to3: 'pile' | string; card: PlayCard | null }

/** The card stand with the pack and the played cards, everyone's hand, and whatever is in the air. It turns towards whoever is looking. */
export class CardTable {
  readonly group = new THREE.Group();
  readonly deck: THREE.Mesh;
  private stand = new THREE.Group();     // leans towards me
  private geometry = leaf();
  private backs: THREE.InstancedMesh;
  private maps = new Map<string, THREE.MeshLambertMaterial>();
  private cream = new THREE.MeshStandardMaterial({ color: '#fff4de', roughness: 0.7 });
  private pile: { mesh: THREE.Mesh; id: string }[] = [];
  private flights: Flight[] = [];
  private ring: THREE.Mesh; private arrows = new THREE.Group();
  private glow = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.5, emissive: '#ffffff', emissiveIntensity: 0.55 });
  private tint = new THREE.Color('#fff'); private side = 1; private pulse = 0;
  private state: CardState | null = null;
  private seats = new Map<string, number>(); private counts = new Map<string, number>();
  private me = '';

  constructor(scene: THREE.Scene, private y: number, private place: (seat: number) => THREE.Vector3, private calm: boolean) {
    const wood = new THREE.MeshStandardMaterial({ color: '#8a5a34', roughness: 0.55 }), felt = new THREE.MeshStandardMaterial({ color: '#2c3a6e', roughness: 0.95 });
    const w = BIG * 2 + 0.22, d = BIG * TALL + 0.1, rise = Math.sin(SLOPE) * d;
    // a low wedge of wood with a felt top
    const side = new THREE.Shape([new THREE.Vector2(0, 0), new THREE.Vector2(d * Math.cos(SLOPE), 0), new THREE.Vector2(d * Math.cos(SLOPE), rise)]);
    const wedge = new THREE.Mesh(new THREE.ExtrudeGeometry(side, { depth: w - 0.05, bevelEnabled: true, bevelSize: 0.012, bevelThickness: 0.012, bevelSegments: 2 }), wood);
    wedge.rotation.y = Math.PI / 2; wedge.position.set(-w / 2 + 0.025, y + 0.012, (d * Math.cos(SLOPE)) / 2);
    this.stand.position.set(0, y + rise / 2 + 0.026, 0); this.stand.rotation.x = SLOPE;
    const top = new THREE.Mesh(roundedBox(w, 0.022, d, 2, 0.01), wood), cloth = new THREE.Mesh(roundedBox(w - 0.05, 0.012, d - 0.05, 2, 0.006), felt), lip = new THREE.Mesh(roundedBox(w, 0.05, 0.028, 2, 0.01), wood);
    cloth.position.y = 0.011; lip.position.set(0, 0.018, d / 2); this.stand.add(top, cloth, lip);
    this.deck = new THREE.Mesh(new THREE.BoxGeometry(BIG, 1, BIG * TALL), ['#f3e7cf', '#f3e7cf', '#f3e7cf', '#f3e7cf', '#f3e7cf', '#f3e7cf'].map((color) => new THREE.MeshStandardMaterial({ color, roughness: 0.8 })));
    this.deck.position.set(-BIG / 2 - 0.05, 0, 0);
    const lid = new THREE.Mesh(this.geometry, [this.face(null), this.cream]); lid.name = 'lid'; lid.scale.setScalar(BIG); this.stand.add(this.deck, lid); lid.position.x = this.deck.position.x;
    this.backs = new THREE.InstancedMesh(this.geometry, [this.face(null), this.cream], HOLD); this.backs.count = 0; this.backs.frustumCulled = false;
    this.ring = new THREE.Mesh(new THREE.TorusGeometry(RING, 0.013, 8, 72), this.glow); this.ring.rotation.x = Math.PI / 2; this.ring.position.y = y + 0.012;
    const tip = new THREE.Shape([new THREE.Vector2(0.11, 0), new THREE.Vector2(-0.075, 0.09), new THREE.Vector2(-0.03, 0), new THREE.Vector2(-0.075, -0.09)]);
    for (let i = 0; i < 6; i++) { const a = (i * Math.PI) / 3, m = new THREE.Mesh(new THREE.ExtrudeGeometry(tip, { depth: 0.012, bevelEnabled: false }), this.glow); m.rotation.set(-Math.PI / 2, 0, 0); const h = new THREE.Group(); h.position.set(Math.sin(a) * RING, y + 0.014, Math.cos(a) * RING); h.rotation.y = a + Math.PI; h.add(m); this.arrows.add(h); }
    this.group.add(wedge, this.stand); scene.add(this.group, this.backs, this.ring, this.arrows);
    for (const o of [wedge, top, lip, this.deck, this.backs]) o.castShadow = true;
    for (const o of [top, cloth, wedge]) o.receiveShadow = true;
    this.show(false);
  }
  private face(card: Look | null) {
    const key = card ? `${card.colour}-${card.kind}` : 'back';
    let m = this.maps.get(key);
    if (!m) {
      const map = new THREE.CanvasTexture(cardCanvas(card)); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 8;
      // partly lit by itself: a card you can't read in a dim corner is no use
      m = new THREE.MeshLambertMaterial({ map, emissiveMap: map, emissive: '#ffffff', emissiveIntensity: card ? 0.76 : 0.6, color: '#585858' }); m.toneMapped = false; // the same red here as in my hand
      this.maps.set(key, m);
    }
    return m;
  }
  show(on: boolean) { for (const o of [this.group, this.backs, this.ring, this.arrows]) o.visible = on; if (!on) this.clear(); }
  private clear() { this.flights.forEach((f) => f.mesh?.removeFromParent()); this.flights = []; this.pile.forEach((p) => p.mesh.removeFromParent()); this.pile = []; this.state = null; this.counts.clear(); }
  get busy() { return this.flights.length > 0 || this.pulse > 0; }

  /** `deal`: the round begins, so the cards fly out first. */
  update(s: CardState, me: string, mySeat: number, people: { id: string; seat: number; cards: number }[], deal: boolean) {
    const first = !this.state;
    if (first) this.show(true);
    this.group.rotation.y = -(mySeat * Math.PI) / 4; this.group.updateMatrixWorld(true);
    this.me = me; this.seats = new Map(people.map((p) => [p.id, p.seat]));
    this.counts = new Map(people.map((p) => [p.id, p.cards]));
    if (this.state && this.state.direction !== s.direction) this.pulse = 1;
    this.state = s;
    if (first) { this.side = s.direction; this.tint.set(this.ink); }
    if (first && deal && !this.calm) {
      const most = Math.max(0, ...people.map((p) => p.cards));
      for (let i = 0; i < most; i++) people.forEach((p, j) => { if (i < p.cards) this.toHand(p.id, 0.25 + (i * people.length + j) * Math.min(0.045, 2.4 / (most * people.length))); });
    }
    // Normally the card on top has just flown there. If we came in later, or missed it, put it there.
    if (this.pile.at(-1)?.id !== s.top.id && !this.flights.some((f) => f.card?.id === s.top.id)) this.land(s.top);
  }
  private get ink() { return this.state?.colour ? INKS[this.state.colour].base : '#fff3d8'; }

  // ---- where things are ----

  private at(p: THREE.Vector3, q: THREE.Quaternion, size: number) { return new THREE.Matrix4().compose(p, q, new V(size, size, size)); }
  /** Card `i` of `n` in someone's hand, held up in front of them with its back to the table. */
  private held(id: string, i: number, n: number) {
    const seat = this.seats.get(id) ?? 0, dir = this.place(seat).normalize(), turn = Math.atan2(dir.x, dir.z), spread = Math.min(0.17, 1.15 / Math.max(1, n - 1)), a = (i - (n - 1) / 2) * spread;
    const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, turn + Math.PI, 0)).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.PI / 2 - 0.3, 0, 0))).multiply(new THREE.Quaternion().setFromAxisAngle(new V(0, 1, 0), a));
    const foot = dir.multiplyScalar(FAN).setY(this.y + 0.035), up = new V(0, 0, -1).applyQuaternion(q), out = new V(0, 1, 0).applyQuaternion(q);
    return this.at(foot.addScaledVector(up, SMALL * TALL * 0.5).addScaledVector(out, i * 0.0022), q, SMALL);
  }
  /** Where my own cards come from: the bottom of my screen. */
  private mine() { const dir = this.place(this.seats.get(this.me) ?? 0).normalize(); return this.at(dir.multiplyScalar(1.5).setY(this.y + 0.34), new THREE.Quaternion().setFromEuler(new THREE.Euler(1, Math.atan2(dir.x, dir.z), 0, 'YXZ')), SMALL * 1.7); }
  private hand(id: string) { const n = this.counts.get(id) ?? 1; return id === this.me ? this.mine() : this.held(id, Math.max(0, n - 1) / 2, n); }
  private onStand(p: THREE.Vector3, turn: number) { return new THREE.Matrix4().multiplyMatrices(this.stand.matrixWorld, this.at(p, new THREE.Quaternion().setFromAxisAngle(new V(0, 1, 0), turn), BIG)); }
  private get height() { return 0.02 + (this.state?.deckLeft ?? 60) * 0.0021; }
  private packTop() { return this.onStand(new V(this.deck.position.x, this.height + 0.02, 0), 0); }
  private slot(id: string, i: number) { let h = 0; for (const c of id) h = (h * 31 + c.charCodeAt(0)) | 0; const r = (n: number) => (((h >>> n) & 255) / 255 - 0.5); return { p: new V(BIG / 2 + 0.05 + r(3) * 0.035, 0.024 + i * 0.005, r(11) * 0.035), turn: r(17) * 0.34 }; }

  // ---- moving ----

  private land(card: PlayCard) {
    const mesh = new THREE.Mesh(this.geometry, [this.face(card), this.cream]), { p, turn } = this.slot(card.id, Math.min(7, this.pile.length));
    mesh.scale.setScalar(BIG); mesh.position.copy(p); mesh.rotation.y = turn; mesh.castShadow = true;
    this.stand.add(mesh);
    // A card that comes in late slides under the one that counts now.
    const late = card.id !== this.state?.top.id && this.pile.at(-1)?.id === this.state?.top.id; this.pile.splice(late ? -1 : this.pile.length, 0, { mesh, id: card.id });
    if (this.pile.length > 8) this.pile.shift()!.mesh.removeFromParent();
    this.pile.forEach((q, i) => { q.mesh.position.y = 0.024 + i * 0.005; });
  }
  /** Someone plays a card: it spins from their hand onto the pile. */
  play(id: string, card: PlayCard) {
    if (!this.state) return;
    if (this.calm) return this.land(card);
    const mesh = new THREE.Mesh(this.geometry, [this.face(card), this.cream]); mesh.castShadow = true; mesh.matrixAutoUpdate = false; this.group.parent!.add(mesh);
    const { p, turn } = this.slot(card.id, 7);
    this.flights.push({ mesh, from: this.hand(id), to: () => this.onStand(p, turn), t: 0, wait: 0, time: id === this.me ? 0.42 : 0.55, spin: card.colour ? 1 : 2, to3: 'pile', card });
  }
  /** Cards go from the pack to someone's hand. */
  draw(id: string, count: number) { if (this.state && !this.calm) for (let i = 0; i < Math.min(count, 12); i++) this.toHand(id, i * 0.13); }
  private toHand(id: string, wait: number) { this.flights.push({ mesh: null, from: this.packTop(), to: () => this.hand(id), t: 0, wait, time: 0.46, spin: 0, to3: id, card: null }); }
  /** Two hands change places, or with null all of them go round. */
  swap(a: string, b: string | null) {
    if (!this.state || this.calm) return;
    const fly = (from: string, to: string) => { for (let i = 0; i < 4; i++) this.flights.push({ mesh: null, from: this.hand(from), to: () => this.hand(to), t: 0, wait: i * 0.07, time: 0.75, spin: 0, to3: '', card: null }); };
    if (b) { fly(a, b); fly(b, a); } else { const ids = [...this.counts.keys()].filter((x) => this.counts.get(x)).sort((x, y) => this.seats.get(x)! - this.seats.get(y)!); ids.forEach((x, i) => fly(x, ids[(i + this.state!.direction + ids.length) % ids.length])); }
  }

  /** `hideMine`: my own hand is at the bottom of my screen. When I look around, I see it in front of me. */
  step(dt: number, real: number, clock: number, ready: (id: string) => boolean) {
    const { state: s } = this;
    if (!s) return;
    this.stand.updateMatrixWorld();
    const k = this.calm ? 1 : 1 - Math.exp(-dt * 6), lid = this.stand.getObjectByName('lid')!, h = Math.max(0.006, this.height);
    this.deck.visible = lid.visible = s.deckLeft > 0; this.deck.scale.y = h; this.deck.position.y = 0.017 + h / 2; lid.position.y = 0.019 + h;
    this.tint.lerp(new THREE.Color(this.ink), k); this.glow.color.copy(this.tint); this.glow.emissive.copy(this.tint);
    // The arrows walk the way the turns go. When that changes they shrink, turn round and grow again.
    this.side += (s.direction - this.side) * k; this.pulse = Math.max(0, this.pulse - dt * 1.4);
    if (!this.calm) this.arrows.rotation.y -= dt * 0.34 * this.side;
    const swell = 1 + Math.sin(this.pulse * Math.PI) * 0.5;
    this.arrows.children.forEach((a) => { a.scale.set(this.side * swell, swell, swell); }); this.ring.scale.setScalar(1 + Math.sin(this.pulse * Math.PI) * 0.03);
    this.glow.emissiveIntensity = 0.55 + Math.sin(clock * 2.2) * 0.1;

    let n = 0;
    const put = (m: THREE.Matrix4) => { if (n < HOLD) this.backs.setMatrixAt(n++, m); }, m = new THREE.Matrix4(), p0 = new V(), p1 = new V(), q0 = new THREE.Quaternion(), q1 = new THREE.Quaternion(), s0 = new V(), s1 = new V();
    const coming = new Map<string, number>();
    this.flights = this.flights.filter((f) => {
      if ((f.wait -= real) > 0) { if (f.to3 && f.to3 !== 'pile') coming.set(f.to3, (coming.get(f.to3) ?? 0) + 1); return true; }
      f.t += real / f.time;
      if (f.t >= 1) { f.mesh?.removeFromParent(); if (f.card) this.land(f.card); return false; }
      if (f.to3 && f.to3 !== 'pile') coming.set(f.to3, (coming.get(f.to3) ?? 0) + 1);
      const e = f.t * f.t * (3 - 2 * f.t);
      f.from.decompose(p0, q0, s0); f.to().decompose(p1, q1, s1);
      p0.lerp(p1, e); p0.y += Math.sin(f.t * Math.PI) * (f.mesh ? 0.42 : 0.3); q0.slerp(q1, e); s0.lerp(s1, e);
      if (f.spin) q0.multiply(new THREE.Quaternion().setFromAxisAngle(new V(0, 1, 0), (1 - e) * f.spin * Math.PI * 2));
      m.compose(p0, q0, s0);
      if (f.mesh) f.mesh.matrix.copy(m); else put(m);
      return true;
    });
    for (const [id, count] of this.counts) {
      if (id === this.me || !ready(id)) continue;
      const have = count - (coming.get(id) ?? 0);
      for (let i = 0; i < Math.min(have, 22); i++) put(this.held(id, i, Math.min(have, 22)));
    }
    this.backs.count = n; this.backs.instanceMatrix.needsUpdate = true;
  }

  dispose() {
    this.clear();
    for (const root of [this.group, this.ring, this.arrows]) { root.traverse((o) => { const x = o as THREE.Mesh; if (x.isMesh) { x.geometry.dispose(); for (const mat of [x.material].flat()) mat.dispose(); } }); root.removeFromParent(); }
    this.backs.dispose(); this.backs.removeFromParent(); this.geometry.dispose(); this.cream.dispose();
    for (const mat of this.maps.values()) { mat.map?.dispose(); mat.dispose(); }
  }
}

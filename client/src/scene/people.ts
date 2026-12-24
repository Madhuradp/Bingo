import * as THREE from 'three';
import type { Treat } from '../../../shared/types.ts';
import { Kit, type Stuff } from './kit.ts';
import { dress } from './festive.ts';
import { HEAD, HeadKit, design } from './mascots.ts';
import { puff } from './rooms/common.ts';
import { beside, type Drink, type Snack } from './table.ts';

const UP = new THREE.Vector3(0, 1, 0);
/** Height of the hips when standing. Short legs. */
const STAND = 0.37;
const smooth = (x: number) => { const t = Math.min(1, Math.max(0, x)); return t * t * (3 - 2 * t); };
/** Seconds for one sip or one bite. The server lets nobody have the next one sooner. */
const TREAT = 1.95;
/** How much taller something festive makes them. */
export const extra = (wear: string) => (wear && wear !== 'marigold' ? 0.18 : 0);
/** From here to there and back: 0 before `from`, 1 between, 0 again after `to`. */
const there = (t: number, from: number, to: number, ease: number) => smooth((t - from) / ease) * (1 - smooth((t - to) / ease));

/** One stretchy arm: a sleeve from shoulder to wherever the hand is. */
class Arm {
  hand = new THREE.Vector3();
  want = new THREE.Vector3();
  private sleeve: THREE.Mesh;
  private palm: THREE.Mesh;
  constructor(parent: THREE.Object3D, private shoulder: THREE.Vector3, sleeve: string, skin: string, stuff: Stuff) {
    // the same surfaces as the rest of the body
    const paint = (g: THREE.BufferGeometry, color: string) => { const holder = new THREE.Group(), k = new Kit(holder, 5, false); k.add(g, color, { of: stuff }); k.finish(); return holder.children[0] as THREE.Mesh; };
    this.sleeve = paint(new THREE.CylinderGeometry(0.055, 0.073, 1, 16).translate(0, 0.5, 0), sleeve);
    this.palm = paint(new THREE.SphereGeometry(0.078, 16, 12), skin);
    this.palm.scale.set(1, 0.62, 1.15);
    this.sleeve.castShadow = this.palm.castShadow = true;
    parent.add(this.sleeve, this.palm);
    this.hand.copy(shoulder);
  }
  update(follow: number) {
    this.hand.lerp(this.want, follow);
    const d = this.hand.clone().sub(this.shoulder), length = Math.max(0.05, d.length());
    this.sleeve.position.copy(this.shoulder);
    this.sleeve.quaternion.setFromUnitVectors(UP, d.divideScalar(length));
    this.sleeve.scale.set(1, length, 1);
    this.palm.position.copy(this.hand);
  }
}

export interface Pose {
  seatHeight: number; tableHeight: number; floor: boolean;
  /** Distance from this chair to the middle of the table. */
  reach: number;
  /** What this place has to drink and eat. Not needed for a photo. */
  served?: { drink: Drink; snack: Snack };
}

export class Person {
  readonly root = new THREE.Group();   // at the hips
  private body = new THREE.Group();
  private head: THREE.Group;
  private eyes: THREE.Group; private happy: THREE.Group;
  private hat = new THREE.Group(); private hatAt = new THREE.Vector3(); private donning = 0;
  private cup: THREE.Group | null = null; private bit: THREE.Group | null = null; private steam: THREE.Sprite[] = [];
  private treat: { kind: Treat; t: number } | null = null;
  private blink = 1 + Math.random() * 4;
  private sitting = new THREE.Group();
  private walking = new THREE.Group();
  private legs: THREE.Object3D[] = [];
  private left: Arm; private right: Arm;
  private path: THREE.Vector3[] = [];
  private walked = 0; private distance = 0;
  private seated = 0;                  // 0 walking, 1 settled in the chair
  private leaving = false;
  tapped = false; tapSlot = 0; cheering = false; active = false;
  lookAt: THREE.Vector3 | null = null;
  private pushed = 0;
  private nod = Math.random() * 9;
  gone = false;

  constructor(readonly id: string, public seat: number, readonly mascot: string, readonly wear: string, private spot: THREE.Vector3, private pose: Pose, from: THREE.Vector3[] | null) {
    const d = design(mascot), wide = d.wide ?? 1, body = { of: d.stuff };
    const k = new Kit(this.body, 5, false);
    // a soft pear shape, with round shoulders
    k.turned([[0, -0.085], [0.11, -0.075], [0.192, -0.015], [0.23, 0.08], [0.226, 0.17], [0.196, 0.28], [0.156, 0.38], [0.11, 0.455], [0.07, 0.5], [0, 0.52]], d.top, { s: [1.04 * wide, 1, 0.88 * wide], ...body }, 28);
    for (const x of [-1, 1]) k.ball(0.074, d.sleeve ?? d.top, { p: [x * 0.17 * wide, 0.405, 0.01], ...body }, 14);
    k.at({ s: [1.07 * wide, 1, 1.07 * wide] }, () => d.body?.(k)); // what they wear fits their size
    k.finish();
    this.head = new THREE.Group();
    const h = new HeadKit(this.head, wear);
    h.draw(d.head);
    if (wear) {
      const on = new Kit(this.hat, 5, false); let at: [number, number, number] = [0, 0, 0];
      on.at({ s: HEAD }, () => { at = dress(on, wear, mascot, h); });
      on.finish(); this.hatAt.set(...at).multiplyScalar(HEAD); this.hat.position.copy(this.hatAt); this.head.add(this.hat);
    }
    this.eyes = h.eyes; this.happy = h.happy;
    this.head.position.y = 0.752;
    this.body.add(this.head);

    const s = new Kit(this.sitting, 5, false), leg = { of: d.stuff === 'fur' ? 'fur' as const : 'cloth' as const }, shoe = { of: d.stuff === 'fur' ? 'fur' as const : 'plain' as const };
    if (pose.floor) {
      for (const x of [-1, 1]) { s.pill(0.085, 0.3, d.legs, { p: [x * 0.17, 0.03, 0.2], r: [0.15, x * -0.75, Math.PI / 2], ...leg }); s.ball(0.08, d.shoes, { p: [x * -0.1, 0.0, 0.33], s: [1.2, 0.7, 0.8], ...shoe }, 12); }
    } else {
      for (const x of [-0.11, 0.11]) { s.pill(0.085, 0.27, d.legs, { p: [x, 0.03, 0.18], r: [Math.PI / 2, 0, 0], ...leg }); s.pill(0.07, 0.27, d.legs, { p: [x, -0.18, 0.38], ...leg }); s.soft(0.14, 0.1, 0.25, 0.048, d.shoes, { p: [x, -0.4, 0.43], ...shoe }); }
    }
    s.finish();
    for (const x of [-0.1, 0.1]) {
      const one = new THREE.Group(); one.position.x = x;
      const l = new Kit(one, 5, false);
      l.pill(0.094, 0.14, d.legs, { p: [0, -0.13, 0], ...leg }); l.soft(0.155, 0.105, 0.23, 0.05, d.shoes, { p: [0, -0.318, 0.035], ...shoe });
      l.finish(); this.legs.push(one); this.walking.add(one);
    }
    this.left = new Arm(this.root, new THREE.Vector3(0.17 * wide, 0.405, 0.01), d.sleeve ?? d.top, d.paw, d.stuff);
    this.right = new Arm(this.root, new THREE.Vector3(-0.17 * wide, 0.405, 0.01), d.sleeve ?? d.top, d.paw, d.stuff);
    this.root.add(this.body, this.sitting, this.walking);
    if (pose.served) {
      const { drink, snack } = pose.served, made = (draw: (k: Kit) => void) => { const g = new THREE.Group(), k = new Kit(g, 5, false); draw(k); k.finish(); g.visible = false; this.root.add(g); return g; };
      this.cup = made((k) => drink.draw(k, seat)); this.bit = made(snack.piece);
      if (drink.hot) for (let i = 0; i < 2; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: puff(), transparent: true, depthWrite: false, opacity: 0 })); this.steam.push(s); this.root.add(s); }
    }
    this.root.traverse((o) => { o.receiveShadow = false; }); // small round shapes shade themselves badly

    if (from) this.route([...from, spot]);
    else { this.root.position.copy(spot).setY(pose.seatHeight); this.face(new THREE.Vector3(), 1); this.seated = 1; }
  }

  private route(points: THREE.Vector3[]) {
    this.path = points.map((p) => p.clone().setY(0));
    this.walked = 0;
    this.distance = this.path.slice(1).reduce((d, p, i) => d + p.distanceTo(this.path[i]), 0);
    this.root.position.copy(this.path[0]);
  }
  /** Get up and walk out. */
  exit(points: THREE.Vector3[]) { this.leaving = true; this.route([this.spot, ...points]); this.seated = 0; }

  /** Get up and walk to another chair. */
  moveTo(seat: number, spot: THREE.Vector3, points: THREE.Vector3[]) { this.seat = seat; this.route([this.root.position, ...points, spot]); this.spot = spot; this.seated = 0; }
  /** While looking through their own eyes, a player doesn't see their own head. */
  showBody(on: boolean) { this.body.visible = on; }

  get settled() { return this.seated >= 1; }
  push() { this.pushed = 1; }
  /** Eyes shut happily, as in ^ ^. */
  private beam(on: boolean) { this.happy.visible = on; this.eyes.visible = !on; }

  private face(target: THREE.Vector3, follow: number) {
    const want = Math.atan2(target.x - this.root.position.x, target.z - this.root.position.z);
    let turn = want - this.root.rotation.y;
    turn = Math.atan2(Math.sin(turn), Math.cos(turn));
    this.root.rotation.y += turn * follow;
  }

  /** Just above the head, and above whatever is on it. */
  headTop(out: THREE.Vector3) { return out.copy(this.root.position).setY(this.root.position.y + 1.16 + extra(this.wear)); }
  showLegs() { this.sitting.visible = this.seated > 0.3; this.walking.visible = this.seated <= 0.3; }

  /** Hold still for a group photo: standing here, turned to the camera, in one of a few poses. */
  poseFor(x: number, z: number, y: number, turn: number, pose: number) {
    const [l, r] = ([
      [[0.36, 0.92, 0.1], [-0.36, 0.92, 0.1]], [[0.3, 0.1, 0.05], [-0.24, 0.98, 0.16]], [[0.24, 0.98, 0.16], [-0.3, 0.1, 0.05]],
      [[0.08, 0.34, 0.27], [-0.08, 0.34, 0.27]], [[0.5, 0.52, 0.06], [-0.5, 0.52, 0.06]], [[0.26, 0.2, 0.2], [-0.46, 0.78, 0.06]],
    ] as [[number, number, number], [number, number, number]][])[pose % 6];
    this.root.position.set(x, STAND + y, z); this.root.rotation.y = turn;
    this.sitting.visible = false; this.walking.visible = true;
    this.head.rotation.set(0, 0, [0.06, -0.12, 0.12, 0, -0.06, 0.1][pose % 6]);
    this.left.want.set(...l); this.right.want.set(...r);
    this.left.update(1); this.right.update(1);
    if (this.legs[0]) { this.legs[0].rotation.x = 0; this.legs[1].rotation.x = 0; }
    this.beam(pose === 0);
  }

  /** Whatever they just put on drops onto their head. */
  dressed() { if (this.wear) this.donning = 1; }

  /** A sip or a bite. Anything that matters in the game ends it at once. */
  have(kind: Treat) { if (this.cup && this.settled && !this.tapped) this.treat = { kind, t: 0 }; }
  /** Where the mouth is, with the head as it is held now. */
  private mouth(forward: number) { const a = this.head.rotation.x, y = -0.107; return new THREE.Vector3(0, 0.752 + y * Math.cos(a) - forward * Math.sin(a), y * Math.sin(a) + forward * Math.cos(a)); }
  /** Moves the arms and what they hold. Returns how far the head tips back: far for a sip, a little for a good bite. */
  private enjoy(dt: number, table: number): number {
    const treat = this.treat!, t = (treat.t += dt), { drink } = this.pose.served!;
    if (t >= TREAT) { this.treat = null; return 0; }
    if (treat.kind === 'sip') {
      const up = there(t, 0.22, 1.42, 0.42), tip = there(t, 0.64, 1.3, 0.24), a = drink.tilt * tip, [ly, lz] = drink.lip, m = this.mouth(0.35), cup = this.cup!;
      cup.position.set(0, table, 0.7).lerp(m.sub(new THREE.Vector3(0, ly * Math.cos(a) + lz * Math.sin(a), lz * Math.cos(a) - ly * Math.sin(a))), up);
      cup.rotation.x = -a;
      const grip = new THREE.Vector3(0, Math.max(0.05, Math.min(0.1, ly * 0.45)), 0).applyAxisAngle(new THREE.Vector3(1, 0, 0), -a).add(cup.position), hold = there(t, 0, 1.72, 0.2);
      for (const [arm, s] of [[this.left, 1], [this.right, -1]] as const) arm.want.lerp(grip.clone().setX(s * (drink.wide + 0.05)), hold);
      return tip * 0.3;
    }
    const [x, , z] = beside(this.seat), side = Math.sign(x), up = there(t, 0.36, 1.62, 0.36), arm = side > 0 ? this.left : this.right, bites = Math.max(0, Math.min(3, Math.floor((t - 0.62) / 0.33)));
    const chew = there(t, 0.72, 1.7, 0.1), piece = new THREE.Vector3(x, table + 0.085, z).lerp(this.mouth(0.4), up);
    piece.z += chew * Math.abs(Math.sin(((t - 0.62) / 0.33) * Math.PI)) * 0.05;
    this.bit!.visible = t > 0.34 && bites < 3; this.bit!.position.copy(piece); this.bit!.scale.setScalar([1.3, 1, 0.66, 0.01][bites]); this.bit!.rotation.set(0, side * 0.25, 0);
    arm.want.lerp(piece.clone().add(new THREE.Vector3(side * 0.075, -0.06, 0.005)), there(t, 0, 1.72, 0.22));
    this.head.scale.y = 1 + chew * Math.sin(t * 24) * 0.022;
    return there(t, 1.0, 1.75, 0.12) * 0.1;
  }

  /** Returns true while something is moving. */
  update(t: number, dt: number, calm: boolean): boolean {
    const k = 1 - Math.exp(-dt * 9);
    let busy = false, back = 0;
    this.head.scale.y = 1; if (this.bit) this.bit.visible = false;
    if (this.path.length) {
      busy = true;
      this.walked += dt * 3.7;
      let left = this.walked, i = 0;
      while (i < this.path.length - 2 && left > this.path[i].distanceTo(this.path[i + 1])) { left -= this.path[i].distanceTo(this.path[i + 1]); i++; }
      const a = this.path[i], b = this.path[i + 1];
      const f = Math.min(1, left / Math.max(0.01, a.distanceTo(b)));
      const step = t * 11;
      this.root.position.set(a.x + (b.x - a.x) * f, STAND + Math.abs(Math.sin(step)) * 0.05, a.z + (b.z - a.z) * f);
      this.face(b, 1 - Math.exp(-dt * 10));
      this.legs[0].rotation.x = Math.sin(step) * 0.7; this.legs[1].rotation.x = -Math.sin(step) * 0.7;
      this.left.want.set(0.27, 0.12, Math.sin(-step) * 0.18); this.right.want.set(-0.27, 0.12, Math.sin(step) * 0.18);
      if (this.walked >= this.distance) { this.path = []; if (this.leaving) this.gone = true; }
    } else {
      if (this.seated < 1) {
        busy = true;
        this.seated = Math.min(1, this.seated + dt * 2.4);
        const s = smooth(this.seated);
        this.root.position.copy(this.spot).setY(STAND + (this.pose.seatHeight - STAND) * s + Math.sin(s * Math.PI) * 0.12);
      }
      this.face(new THREE.Vector3(), k);
      const table = this.pose.tableHeight - this.pose.seatHeight, onTable = table + 0.045;
      if (this.tapped || this.pushed > 0 || !this.settled) this.treat = null;
      this.pushed = Math.max(0, this.pushed - dt * 2.6);
      const push = Math.sin(this.pushed * Math.PI);
      const edge = this.pose.reach - 1.2;
      if (this.tapped) {
        const a = this.tapSlot * 2.4;
        this.right.want.set(Math.sin(a) * 0.12, onTable + 0.035 * this.tapSlot, this.pose.reach + Math.cos(a) * 0.1);
        this.left.want.set(0.2, onTable, edge);
      } else if (this.cheering) {
        const w = calm ? 0 : Math.sin(t * 9) * 0.07;
        this.left.want.set(0.34 + w, 0.95, 0.05); this.right.want.set(-0.34 + w, 0.95, 0.05);
      } else {
        this.left.want.set(0.19 + push * 0.42, onTable, edge + push * 0.18);
        this.right.want.set(-0.19, onTable, edge);
      }
      if (this.treat) { busy = true; back = this.enjoy(dt, table); }
      if (this.cup) {
        if (this.treat?.kind !== 'sip') { this.cup.position.lerp(new THREE.Vector3(0, table, 0.7), this.cup.visible ? k : 1); this.cup.rotation.x *= 1 - k; }
        this.cup.visible = this.settled;
      }
    }
    if (this.cup && !this.settled) this.cup.visible = false;
    this.steam.forEach((s, i) => {
      const f = (t * 0.28 + i / 2 + this.nod) % 1, c = this.cup!;
      s.visible = c.visible && this.treat?.kind !== 'sip'; if (!s.visible) return;
      s.position.set(Math.sin(f * 5 + i * 3) * 0.03, c.position.y + 0.13 + f * 0.34, c.position.z); s.scale.setScalar(0.06 + f * 0.15); s.material.opacity = Math.sin(f * Math.PI) * 0.3;
    });
    if (this.donning > 0) { // falls, squashes a little, settles
      busy = true; this.donning = Math.max(0, this.donning - dt * 1.7);
      const f = 1 - this.donning, drop = smooth(f / 0.45), wob = Math.exp(-Math.max(0, f - 0.42) * 9) * Math.sin(Math.max(0, f - 0.42) * 26) * 0.22;
      this.hat.position.copy(this.hatAt).y += (1 - drop) * 0.5; this.hat.scale.set(1 + wob * 0.5, Math.max(0.2, 1 - wob), 1 + wob * 0.5); this.hat.rotation.z = (1 - drop) * 0.5;
    }
    const cheer = this.cheering && !this.treat; // even a winner sits still to drink
    const lean = this.tapped ? 0.42 : this.active ? 0.13 : 0.02;
    this.body.rotation.x += (lean + this.pushed * 0.1 - this.body.rotation.x) * k;
    this.body.position.y = calm ? 0 : Math.sin(t * 1.7 + this.nod) * 0.008 + (cheer ? Math.abs(Math.sin(t * 9)) * 0.06 : 0);
    let yaw = 0, pitch = 0.12;
    if (this.lookAt && this.settled) {
      const d = this.lookAt.clone().sub(this.root.position);
      yaw = Math.atan2(d.x, d.z) - this.root.rotation.y;
      yaw = Math.max(-1.1, Math.min(1.1, Math.atan2(Math.sin(yaw), Math.cos(yaw)))); pitch = 0;
    }
    if (!calm) yaw += Math.sin(t * 0.6 + this.nod * 3) * 0.12;
    if (this.treat) { yaw = 0; pitch = 0.05 - back; } // eyes on the cup
    // a curious tilt of the head, and a blink every few seconds
    const tilt = calm ? 0 : Math.sin(t * 0.43 + this.nod * 5) * 0.07 + (cheer ? Math.sin(t * 9) * 0.1 : 0);
    this.head.rotation.z += (tilt - this.head.rotation.z) * k * 0.6;
    this.beam((cheer && this.settled) || back > 0.06);
    if (!calm && (this.blink -= dt) < 0) this.blink = Math.random() < 0.2 ? 0.3 : 2 + Math.random() * 4;
    this.eyes.scale.y = this.blink < 0.15 ? 1 - Math.sin((this.blink / 0.15) * Math.PI) * 0.92 : 1;
    this.head.rotation.y += (yaw - this.head.rotation.y) * k * 0.6;
    this.head.rotation.x += (pitch - this.body.rotation.x * 0.7 - this.head.rotation.x) * k * 0.6;
    const quick = 1 - Math.exp(-dt * (this.treat ? 30 : this.tapped ? 22 : 10));
    this.left.update(quick); this.right.update(quick);
    return busy || this.pushed > 0 || this.cheering || this.right.hand.distanceToSquared(this.right.want) > 0.0004;
  }

  dispose() { this.root.removeFromParent(); this.root.traverse((o) => { if (o instanceof THREE.Mesh) { o.geometry.dispose(); (o.material as THREE.Material).dispose(); } else if (o instanceof THREE.Sprite) o.material.dispose(); }); }
}

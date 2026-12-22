import * as THREE from 'three';
import { Kit } from './kit.ts';

const LOOKS = [
  { skin: '#c98d62', hair: '#241a17', top: '#d9483b', style: 'bun' },
  { skin: '#8d5a3b', hair: '#1a1413', top: '#e8b23c', style: 'short' },
  { skin: '#eebd96', hair: '#6b3a22', top: '#3f7d6e', style: 'long' },
  { skin: '#b57a50', hair: '#1e1716', top: '#4766ad', style: 'curly' },
  { skin: '#deab7f', hair: '#2b1e1a', top: '#e58a4e', style: 'pony' },
  { skin: '#6f452e', hair: '#17110f', top: '#8f5aa0', style: 'puffs' },
  { skin: '#e6b48c', hair: '#3a2a22', top: '#5f9a4c', style: 'beanie' },
  { skin: '#a96d47', hair: '#221917', top: '#d8728f', style: 'bob' },
] as const;

function headMesh(look: (typeof LOOKS)[number], bot: boolean, glasses: boolean) {
  const g = new THREE.Group(), k = new Kit(g, 3, false);
  if (bot) {
    k.soft(0.46, 0.38, 0.4, 0.1, '#c9d3d8', { p: [0, 0.02, 0] });
    k.soft(0.37, 0.25, 0.06, 0.05, '#23333b', { p: [0, 0.02, 0.19] });
    for (const x of [-0.08, 0.08]) k.glow(new THREE.SphereGeometry(0.034, 10, 8), '#9ff5df', { p: [x, 0.04, 0.22], s: [1, 1.2, 0.5] });
    k.cyl(0.012, 0.012, 0.14, '#8a979d', { p: [0, 0.27, 0] }, 6);
    k.glow(new THREE.SphereGeometry(0.036, 8, 6), look.top, { p: [0, 0.35, 0] });
    for (const x of [-0.24, 0.24]) k.cyl(0.06, 0.06, 0.05, look.top, { p: [x, 0.02, 0], r: [0, 0, Math.PI / 2] }, 12);
  } else {
    k.ball(0.225, look.skin, { s: [1, 1.04, 0.98] }, 22);
    for (const x of [-0.222, 0.222]) k.ball(0.045, look.skin, { p: [x, -0.01, 0] }, 8);
    for (const x of [-0.078, 0.078]) {
      k.ball(0.026, '#1c1412', { p: [x, 0.015, 0.208], s: [1, 1.35, 0.6] }, 10);
      k.ball(0.008, '#ffffff', { p: [x + 0.008, 0.03, 0.223] }, 5);
      k.ball(0.036, new THREE.Color(look.skin).lerp(new THREE.Color('#e0503c'), 0.32), { p: [x * 1.65, -0.055, 0.178], s: [1, 0.6, 0.5] }, 8);
    }
    k.ring(0.045, 0.009, '#6b2a22', { p: [0, -0.052, 0.213], r: [0, 0, Math.PI * 1.15] }, Math.PI * 0.7);
    if (glasses) {
      for (const x of [-0.08, 0.08]) k.ring(0.058, 0.009, '#2b2b2f', { p: [x, 0.015, 0.222] });
      k.box(0.05, 0.01, 0.01, '#2b2b2f', { p: [0, 0.025, 0.228] });
    }
    const cap = (color: THREE.ColorRepresentation, size = 1.09, cover = 0.5, tilt = -0.42) =>
      k.add(new THREE.SphereGeometry(0.225 * size, 22, 12, 0, Math.PI * 2, 0, Math.PI * cover), color, { r: [tilt, 0, 0], s: [1.02, 1.05, 1.02] });
    const h = look.hair;
    if (look.style !== 'beanie') cap(h);
    if (look.style === 'bun') k.ball(0.1, h, { p: [0, 0.27, -0.09] });
    if (look.style === 'short') for (let i = 0; i < 5; i++) k.ball(0.065, h, { p: [-0.12 + i * 0.06, 0.2, 0.09], s: [1, 0.7, 1] }, 8);
    if (look.style === 'long') { k.soft(0.43, 0.44, 0.17, 0.085, h, { p: [0, -0.12, -0.14] }); }
    if (look.style === 'bob') { k.soft(0.49, 0.3, 0.3, 0.13, h, { p: [0, -0.02, -0.09] }); }
    if (look.style === 'curly') for (let i = 0; i < 17; i++) { const a = i * 2.4, y = 0.05 + (i / 17) * 0.2, r = Math.sqrt(Math.max(0, 0.062 - y * y)); k.ball(0.078, h, { p: [Math.sin(a) * r, y + 0.02, Math.cos(a) * r * 0.85 - 0.05] }, 8); }
    if (look.style === 'pony') { k.ball(0.055, look.top, { p: [0, 0.15, -0.21] }, 8); k.pill(0.065, 0.2, h, { p: [0, 0.02, -0.285], r: [0.3, 0, 0] }); }
    if (look.style === 'puffs') for (const x of [-0.18, 0.18]) k.ball(0.105, h, { p: [x, 0.19, -0.05] });
    if (look.style === 'beanie') { cap('#b3433c', 1.13, 0.47, -0.25); k.ring(0.222, 0.032, '#d9695b', { p: [0, 0.055, -0.012], r: [Math.PI / 2 - 0.25, 0, 0] }); k.ball(0.055, '#f0e2cf', { p: [0, 0.27, -0.06] }, 8); k.soft(0.42, 0.14, 0.2, 0.07, h, { p: [0, -0.03, -0.12] }); }
  }
  k.finish();
  return g;
}

const UP = new THREE.Vector3(0, 1, 0);
const smooth = (x: number) => { const t = Math.min(1, Math.max(0, x)); return t * t * (3 - 2 * t); };

/** One stretchy arm: a sleeve from shoulder to wherever the hand is. */
class Arm {
  hand = new THREE.Vector3();
  want = new THREE.Vector3();
  private sleeve: THREE.Mesh;
  private palm: THREE.Mesh;
  constructor(parent: THREE.Object3D, private shoulder: THREE.Vector3, sleeve: string, skin: string) {
    this.sleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.066, 1, 10).translate(0, 0.5, 0), new THREE.MeshStandardMaterial({ color: sleeve, roughness: 0.85 }));
    this.palm = new THREE.Mesh(new THREE.SphereGeometry(0.072, 12, 9), new THREE.MeshStandardMaterial({ color: skin, roughness: 0.7 }));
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
}

export class Person {
  readonly root = new THREE.Group();   // at the hips
  private body = new THREE.Group();
  private head: THREE.Group;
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

  constructor(readonly id: string, public seat: number, lookIndex: number, bot: boolean, private spot: THREE.Vector3, private pose: Pose, from: THREE.Vector3[] | null) {
    const look = LOOKS[lookIndex % LOOKS.length];
    const k = new Kit(this.body, 5, false);
    k.pill(0.185, 0.2, look.top, { p: [0, 0.27, 0], s: [1.08, 1, 0.88] });
    k.ball(0.2, look.top, { p: [0, 0.1, 0], s: [1.12, 0.75, 1] });
    if (bot) k.soft(0.2, 0.16, 0.04, 0.02, '#c9d3d8', { p: [0, 0.3, 0.155] });
    else { k.cyl(0.075, 0.085, 0.12, look.skin, { p: [0, 0.5, 0] }, 12); k.ring(0.085, 0.022, new THREE.Color(look.top).offsetHSL(0, 0, 0.13), { p: [0, 0.475, 0.005], r: [Math.PI / 2, 0, 0] }); }
    k.finish();
    this.head = headMesh(look, bot, lookIndex === 3 || lookIndex === 7);
    this.head.position.y = 0.72;
    this.body.add(this.head);

    const trousers = ['#3a3f55', '#5b4636', '#44503f', '#6a5a4c'][lookIndex % 4];
    const s = new Kit(this.sitting, 5, false);
    if (pose.floor) {
      for (const x of [-1, 1]) { s.pill(0.085, 0.3, trousers, { p: [x * 0.17, 0.03, 0.2], r: [0.15, x * -0.75, Math.PI / 2] }); s.ball(0.075, bot ? '#8a979d' : look.skin, { p: [x * -0.1, 0.0, 0.33], s: [1.2, 0.7, 0.8] }, 8); }
    } else {
      for (const x of [-0.11, 0.11]) { s.pill(0.085, 0.27, trousers, { p: [x, 0.03, 0.18], r: [Math.PI / 2, 0, 0] }); s.pill(0.07, 0.27, trousers, { p: [x, -0.18, 0.38] }); s.soft(0.13, 0.09, 0.24, 0.04, '#33272a', { p: [x, -0.4, 0.43] }); }
    }
    s.finish();
    for (const x of [-0.1, 0.1]) {
      const leg = new THREE.Group(); leg.position.x = x;
      const l = new Kit(leg, 5, false);
      l.pill(0.078, 0.27, trousers, { p: [0, -0.18, 0] }); l.soft(0.13, 0.09, 0.22, 0.04, '#33272a', { p: [0, -0.4, 0.04] });
      l.finish(); this.legs.push(leg); this.walking.add(leg);
    }
    const skin = bot ? '#9aa7ad' : look.skin;
    this.left = new Arm(this.root, new THREE.Vector3(0.2, 0.42, 0.02), look.top, skin);
    this.right = new Arm(this.root, new THREE.Vector3(-0.2, 0.42, 0.02), look.top, skin);
    this.root.add(this.body, this.sitting, this.walking);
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

  private face(target: THREE.Vector3, follow: number) {
    const want = Math.atan2(target.x - this.root.position.x, target.z - this.root.position.z);
    let turn = want - this.root.rotation.y;
    turn = Math.atan2(Math.sin(turn), Math.cos(turn));
    this.root.rotation.y += turn * follow;
  }

  headTop(out: THREE.Vector3) { return out.copy(this.root.position).setY(this.root.position.y + 1.08); }
  showLegs() { this.sitting.visible = this.seated > 0.3; this.walking.visible = this.seated <= 0.3; }

  /** Returns true while something is moving. */
  update(t: number, dt: number, calm: boolean): boolean {
    const k = 1 - Math.exp(-dt * 9);
    let busy = false;
    if (this.path.length) {
      busy = true;
      this.walked += dt * 3.7;
      let left = this.walked, i = 0;
      while (i < this.path.length - 2 && left > this.path[i].distanceTo(this.path[i + 1])) { left -= this.path[i].distanceTo(this.path[i + 1]); i++; }
      const a = this.path[i], b = this.path[i + 1];
      const f = Math.min(1, left / Math.max(0.01, a.distanceTo(b)));
      const step = t * 11;
      this.root.position.set(a.x + (b.x - a.x) * f, 0.46 + Math.abs(Math.sin(step)) * 0.05, a.z + (b.z - a.z) * f);
      this.face(b, 1 - Math.exp(-dt * 10));
      this.legs[0].rotation.x = Math.sin(step) * 0.7; this.legs[1].rotation.x = -Math.sin(step) * 0.7;
      this.left.want.set(0.27, 0.12, Math.sin(-step) * 0.18); this.right.want.set(-0.27, 0.12, Math.sin(step) * 0.18);
      if (this.walked >= this.distance) { this.path = []; if (this.leaving) this.gone = true; }
    } else {
      if (this.seated < 1) {
        busy = true;
        this.seated = Math.min(1, this.seated + dt * 2.4);
        const s = smooth(this.seated);
        this.root.position.copy(this.spot).setY(0.46 + (this.pose.seatHeight - 0.46) * s + Math.sin(s * Math.PI) * 0.12);
      }
      this.face(new THREE.Vector3(), k);
      const onTable = this.pose.tableHeight - this.pose.seatHeight + 0.045;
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
    }
    const lean = this.tapped ? 0.42 : this.active ? 0.13 : 0.02;
    this.body.rotation.x += (lean + this.pushed * 0.1 - this.body.rotation.x) * k;
    this.body.position.y = calm ? 0 : Math.sin(t * 1.7 + this.nod) * 0.008 + (this.cheering ? Math.abs(Math.sin(t * 9)) * 0.06 : 0);
    let yaw = 0, pitch = 0.12;
    if (this.lookAt && this.settled) {
      const d = this.lookAt.clone().sub(this.root.position);
      yaw = Math.atan2(d.x, d.z) - this.root.rotation.y;
      yaw = Math.max(-1.1, Math.min(1.1, Math.atan2(Math.sin(yaw), Math.cos(yaw)))); pitch = 0;
    }
    if (!calm) yaw += Math.sin(t * 0.6 + this.nod * 3) * 0.12;
    this.head.rotation.y += (yaw - this.head.rotation.y) * k * 0.6;
    this.head.rotation.x += (pitch - this.body.rotation.x * 0.7 - this.head.rotation.x) * k * 0.6;
    const quick = 1 - Math.exp(-dt * (this.tapped ? 22 : 10));
    this.left.update(quick); this.right.update(quick);
    return busy || this.pushed > 0 || this.cheering || this.right.hand.distanceToSquared(this.right.want) > 0.0004;
  }

  dispose() { this.root.removeFromParent(); this.root.traverse((o) => { if (o instanceof THREE.Mesh) { o.geometry.dispose(); (o.material as THREE.Material).dispose(); } }); }
}

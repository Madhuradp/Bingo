import * as THREE from 'three';
import type { RoomId } from '../../../shared/types.ts';
import type { CardTable } from './cards.ts';
import { REACH, SMALL, painted, rng, roundedBox, setGlass, sideOf, type Side } from './kit.ts';
import type { Grade } from './look.ts';
import type { Person } from './people.ts';
import type { BuiltRoom } from './rooms/common.ts';
import { ROWS, photoWall } from './rooms/extras.ts';
import { BUILDERS } from './rooms/index.ts';

/** Enough for 8 players with 6 chits each, and some in the air. */
export const CHITS = 80;
const WHITE = new THREE.Color('#fff');
// Softer shadows: crisp where things touch the ground, wider and softer the further away what throws them is.
if (!SMALL) {
  const chunk = THREE.ShaderChunk as Record<string, string>, old = chunk.shadowmap_pars_fragment;
  const from = old.indexOf('shadow = (', old.indexOf('sampler2DShadow shadowMap')), to = old.indexOf(') * 0.2;', from) + 8;
  if (from > 0 && to > from) chunk.shadowmap_pars_fragment = `${old.slice(0, from)}
				float above = 0.0;
				for (int i = 0; i < 5; i++) above += 1.0 - texture(shadowMap, vec3(shadowCoord.xy + vogelDiskSample(i, 5, phi) * radius * 2.4, shadowCoord.z - 0.022));
				vec2 wide = radius * mix(0.55, 2.6, smoothstep(0.0, 0.9, above * 0.2)); shadow = 0.0;
				for (int i = 0; i < 9; i++) shadow += texture(shadowMap, vec3(shadowCoord.xy + vogelDiskSample(i, 9, phi) * wide, shadowCoord.z));
				shadow /= 9.0;${old.slice(to)}`;
}

/**
 * One place with everything in it: its light, its photo wall, the people and the chits.
 * There can be more than one, for example while the next place is being put up, but only one is on the screen.
 */
export class Venue {
  readonly scene = new THREE.Scene();
  readonly room: BuiltRoom;
  readonly wall: THREE.Group;
  /** The main light, the only one that casts shadows. */
  readonly light: THREE.SpotLight | THREE.DirectionalLight;
  readonly flash = new THREE.DirectionalLight('#fffaf0', 0);
  readonly chits: THREE.InstancedMesh;
  readonly people = new Map<string, Person>();
  /** Put on the table when Last Card is played here. */
  cards: CardTable | null = null;
  leaving: Person[] = [];
  frames: { round: number; object: THREE.Group }[] = [];
  private inside = new THREE.Group();
  private sides: { side: Side; object: THREE.Object3D }[];
  private bounce: THREE.WebGLRenderTarget | null = null;
  over = false;

  /** The place has to be fetched first, with `loadRoom`. */
  constructor(readonly id: RoomId, shadows: boolean) {
    const g = this.inside, room = this.room = BUILDERS.get(id)!(g), { key, haze } = room;
    this.wall = photoWall(g, id);
    if (room.polish) for (const o of g.children) if (o.userData.floor) (o.userData.floor as THREE.MeshStandardMaterial).roughness = room.polish;
    if (key.sun) {
      this.light = new THREE.DirectionalLight();
      this.light.shadow.mapSize.set(2048, 2048);
      Object.assign(this.light.shadow, { bias: -0.0005, normalBias: 0.04, radius: 4 });
      Object.assign(this.light.shadow.camera, { left: -8, right: 8, top: 8, bottom: -8, near: 1, far: 50 });
    } else {
      this.light = new THREE.SpotLight('#fff', 30, 14, 0.95, 0.75, 1.4);
      this.light.shadow.mapSize.setScalar(SMALL ? 1024 : 2048);
      Object.assign(this.light.shadow, { bias: -0.0006, normalBias: 0.05, radius: SMALL ? 5 : 8 });
      Object.assign(this.light.shadow.camera, { near: 1, far: 12 });
    }
    this.light.castShadow = shadows;
    // Eyes get used to lamplight and see white as white; do the same here, or every room turns orange.
    g.traverse((o) => { if ((o as THREE.Light).isLight) (o as THREE.Light).color.lerp(WHITE, 0.42); });
    this.light.color.set(key.color).lerp(WHITE, key.sun ? 0 : 0.5); this.light.intensity = key.power; this.light.position.set(...key.from);
    this.scene.background = new THREE.Color(room.background);
    this.scene.fog = haze ? new THREE.Fog(haze.color, haze.from, haze.to) : null;
    // a folded chit: two leaves, not quite shut
    this.chits = new THREE.InstancedMesh(new THREE.BoxGeometry(0.17, 0.006, 0.12), painted(new THREE.MeshStandardMaterial({ color: '#fdfbf4', roughness: 0.75, emissive: '#fff4dd', emissiveIntensity: 0.12 }), 0.96), CHITS * 2);
    this.chits.castShadow = true; this.chits.frustumCulled = false; this.chits.count = 0;
    this.scene.add(this.flash, this.flash.target, g, this.light, this.light.target, new THREE.HemisphereLight(...room.sky), this.chits);
    this.sides = g.children.filter((o) => !(o as THREE.Light).isLight)
      .map((object) => ({ object, side: (object.userData.side as Side) ?? sideOf(new THREE.Box3().setFromObject(object)) }));
  }

  get exposure() { return this.room.exposure ?? 1.05; }
  get grade(): Grade { return this.room.grade ?? {}; }
  /** Glass that really bends light, or the simpler kind. */
  setGlass(fine: boolean) { this.scene.traverse((o) => { const m = o.userData.glass as THREE.MeshPhysicalMaterial | undefined; if (m) setGlass(m, fine); }); }

  /** Gets everything ready to draw. The slow part happens in the background where the device can, so typing and tapping never freeze. */
  async prepare(renderer: THREE.WebGLRenderer, camera: THREE.Camera, out: () => THREE.WebGLRenderTarget | null = () => null) {
    const { scene } = this, compiled = () => Promise.race([renderer.compileAsync(scene, camera), new Promise((r) => setTimeout(r, 6000))]);
    // Photograph the place from the table and let that light everything in it.
    const usual = renderer.toneMapping, plain = new THREE.WebGLRenderTarget(1, 1);
    renderer.toneMapping = THREE.NoToneMapping; renderer.setRenderTarget(plain);
    const first = compiled();
    renderer.setRenderTarget(null); renderer.toneMapping = usual;
    await first; plain.dispose();
    if (this.over) return;
    this.showSides(null);
    const people = [...this.people.values(), ...this.leaving], pmrem = new THREE.PMREMGenerator(renderer);
    this.chits.visible = false; people.forEach((p) => { p.root.visible = false; });
    this.bounce = pmrem.fromScene(scene, 0.05, 0.1, 150, { size: SMALL ? 128 : 256, position: new THREE.Vector3(0, 1.7, 0) });
    this.chits.visible = true; people.forEach((p) => { p.root.visible = true; });
    pmrem.dispose();
    scene.environment = this.bounce.texture;
    scene.environmentIntensity = this.room.bounce ?? 0.7;
    renderer.setRenderTarget(out()); const last = compiled(); renderer.setRenderTarget(null);
    await last;
  }

  /** Seen from here, hide whatever stands between the camera and the table. With null, everything shows. */
  showSides(p: THREE.Vector3 | null) {
    const out = p && { n: -p.z, s: p.z, w: -p.x, e: p.x };
    for (const { side, object } of this.sides) {
      if (!p || !out || side === 'mid' || side === 'far') object.visible = true;
      else if (side === 'over') { // leaves overhead: hide only the ones between the camera and the table
        const c = object.userData.centre as THREE.Vector3, far = Math.hypot(p.x, p.z) || 1, r = (c.x * p.x + c.z * p.z) / far;
        object.visible = c.y - 1.15 > 0.9 + (p.y - 0.9) * (r / far);
      } else if (side.startsWith('post')) { // the camera sways, so there is some room between going and coming back
        const c = object.userData.centre as THREE.Vector3;
        const box = object.userData.box as THREE.Box3 | undefined;
        object.visible = (c.x * p.x + c.z * p.z) / (Math.hypot(p.x, p.z) || 1) < (object.visible ? 2.1 : 1.3)
          && !(box && box.distanceToPoint(p) < (object.visible ? 0.8 : 1.2)) && !(side.startsWith('post-top') && p.y >= 3.4);
      } else {
        const s = side as 'n' | 'e' | 's' | 'w' | 'top', { roof } = this.room;
        // under a sloping roof there is less room the higher you are
        const reach = s === 'top' ? 0 : roof && (s === 'e' || s === 'w') ? Math.min(REACH[s] - 1.5, REACH[s] - 1 - Math.max(0, p.y - 1.1) * roof) : REACH[s] - 1.5;
        object.visible = s === 'top' ? p.y < 3.4 : out[s] < reach;
      }
    }
  }

  /** Hang these on the wall, newest last. Only the latest nine fit; the rest can still be browsed. */
  hang(prints: { round: number; map: THREE.Texture }[]) {
    // The pictures themselves go along to the next place, so they are not thrown away here.
    for (const f of this.frames) { f.object.removeFromParent(); f.object.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh) { m.geometry.dispose(); (m.material as THREE.Material).dispose(); } }); }
    const line = !!this.wall.userData.line, r = rng(5);
    this.frames = prints.slice(-9).map(({ round, map }, i) => {
      const object = new THREE.Group(), w = 0.62, h = w * 0.85;
      const add = (g: THREE.BufferGeometry, m: THREE.MeshStandardMaterialParameters, x: number, y: number, z: number) => { const mesh = new THREE.Mesh(g, new THREE.MeshStandardMaterial(m)); mesh.position.set(x, y, z); object.add(mesh); };
      if (!line) add(roundedBox(w + 0.07, h + 0.07, 0.045, 2, 0.014), { color: ['#6b3f24', '#d9a441', '#3b3f55', '#8a3b32', '#2f6a62'][round % 5], roughness: 0.45, metalness: round % 5 === 1 ? 0.7 : 0 }, 0, 0, 0.02);
      // partly lit by itself, so faces can be made out in dim corners
      add(new THREE.PlaneGeometry(w, h), { map, emissiveMap: map, emissive: '#ffffff', emissiveIntensity: 0.55, color: '#a8a8a8', roughness: 0.5, side: THREE.DoubleSide }, 0, 0, 0.048);
      if (line) for (const x of [-0.24, 0.24]) add(new THREE.BoxGeometry(0.03, 0.085, 0.035), { color: ['#e8574a', '#f2b84b', '#4f9a8a'][round % 3], roughness: 0.6 }, x, h / 2 + 0.005, 0.05);
      object.position.set((i % 3 - 1) * 0.77, ROWS[Math.floor(i / 3)], 0.03); object.rotation.z = (r() - 0.5) * 0.07;
      this.wall.add(object);
      return { round, object };
    });
    this.wall.updateMatrixWorld(true);
  }

  dispose() {
    if (this.over) return;
    this.over = true;
    this.people.forEach((p) => p.dispose()); this.leaving.forEach((p) => p.dispose());
    this.hang([]); this.cards?.dispose();
    this.inside.traverse((o) => {
      const m = o as THREE.Mesh;
      m.geometry?.dispose();
      if (m.material) for (const x of [m.material].flat() as THREE.MeshStandardMaterial[]) { x.map?.dispose(); x.dispose(); }
    });
    this.chits.geometry.dispose(); (this.chits.material as THREE.Material).dispose(); this.chits.dispose();
    this.light.dispose(); this.bounce?.dispose();
  }
}

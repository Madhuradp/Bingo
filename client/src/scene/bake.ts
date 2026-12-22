import * as THREE from 'three';

// Soft shading where things meet: under furniture, in corners, behind cushions.
// Worked out once when a room is built, so it costs nothing while playing.
const CELL = 0.14, X = 100, Y = 32, Z = 100, X0 = -7, Z0 = -7, REACH = 1.05;
const DIRS: [number, number, number][] = Array.from({ length: 22 }, (_, i) => {
  const y = 1 - (2 * (i + 0.5)) / 22, r = Math.sqrt(1 - y * y), a = i * 2.39996;
  return [Math.cos(a) * r, y, Math.sin(a) * r];
});

export class Shade {
  private grid = new Uint8Array(X * Y * Z);

  private put(x: number, y: number, z: number) {
    const i = Math.floor((x - X0) / CELL), j = Math.floor(y / CELL), k = Math.floor((z - Z0) / CELL);
    if (i >= 0 && i < X && j >= 0 && j < Y && k >= 0 && k < Z) this.grid[(k * Y + j) * X + i] = 1;
  }
  private full(x: number, y: number, z: number) {
    if (y < 0) return true;
    const i = Math.floor((x - X0) / CELL), j = Math.floor(y / CELL), k = Math.floor((z - Z0) / CELL);
    return i >= 0 && i < X && j < Y && k >= 0 && k < Z && this.grid[(k * Y + j) * X + i] === 1;
  }
  /** Mark the space a shape fills. */
  add(g: THREE.BufferGeometry) {
    const p = g.attributes.position.array;
    for (let t = 0; t < p.length; t += 9) {
      const ax = p[t], ay = p[t + 1], az = p[t + 2], ux = p[t + 3] - ax, uy = p[t + 4] - ay, uz = p[t + 5] - az, vx = p[t + 6] - ax, vy = p[t + 7] - ay, vz = p[t + 8] - az;
      const m = Math.min(200, Math.ceil(Math.hypot(ux, uy, uz) / CELL / 0.9)) || 1, n = Math.min(200, Math.ceil(Math.hypot(vx, vy, vz) / CELL / 0.9)) || 1;
      for (let i = 0; i <= m; i++) for (let j = 0; j <= n; j++) { const u = i / m, v = j / n; if (u + v > 1.001) break; this.put(ax + ux * u + vx * v, ay + uy * u + vy * v, az + uz * u + vz * v); }
    }
  }
  /** 1 = open to the light, lower = tucked away. */
  at(x: number, y: number, z: number, nx: number, ny: number, nz: number) {
    let blocked = 0, total = 0;
    for (const [dx, dy, dz] of DIRS) {
      const w = dx * nx + dy * ny + dz * nz;
      if (w < 0.12) continue;
      total += w;
      for (let s = 0.24; s < REACH; s += 0.16) if (this.full(x + dx * s + nx * 0.04, y + dy * s + ny * 0.04, z + dz * s + nz * 0.04)) { blocked += w * (1 - s / (REACH + 0.15)); break; }
    }
    return total ? 1 - blocked / total : 1;
  }
  /** Darken a shape's own colours. */
  apply(g: THREE.BufferGeometry, strength = 0.95) {
    const p = g.attributes.position.array, n = g.attributes.normal.array, c = g.attributes.color.array as Float32Array;
    let lx = 1e9, ly = 0, lz = 0, lnx = 0, lny = 0, a = 1;
    for (let i = 0; i < p.length; i += 3) {
      if (p[i] !== lx || p[i + 1] !== ly || p[i + 2] !== lz || n[i] !== lnx || n[i + 1] !== lny) {
        lx = p[i]; ly = p[i + 1]; lz = p[i + 2]; lnx = n[i]; lny = n[i + 1];
        a = Math.abs(lx) > 7 || Math.abs(lz) > 7 ? 1 : 1 - (1 - this.at(lx, ly, lz, lnx, lny, n[i + 2])) * strength;
      }
      c[i] *= a; c[i + 1] *= a * (0.97 + a * 0.03); c[i + 2] *= a * (0.93 + a * 0.07); // warm shadows
    }
  }
  /** The same shading for the floor, as a see-through dark sheet. */
  sheet() {
    const N = 128, S = 13.6, data = new Uint8Array(N * N * 4);
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const x = ((i + 0.5) / N - 0.5) * S, z = ((j + 0.5) / N - 0.5) * S;
      const edge = Math.min(1, (6.8 - Math.max(Math.abs(x), Math.abs(z))) / 0.6);
      const o = ((N - 1 - j) * N + i) * 4;
      data[o] = 26; data[o + 1] = 13; data[o + 2] = 8;
      data[o + 3] = Math.min(225, (1 - this.at(x, 0.03, z, 0, 1, 0)) * 235 * edge);
    }
    const map = new THREE.DataTexture(data, N, N);
    map.colorSpace = THREE.SRGBColorSpace; map.magFilter = map.minFilter = THREE.LinearFilter; map.needsUpdate = true;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(S, S).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false, toneMapped: false }));
    m.position.y = 0.024; m.renderOrder = 1; m.userData.side = 'mid';
    return m;
  }
}

import * as THREE from 'three';

// Soft shading where things meet: under furniture, in corners, behind cushions.
// Worked out once when a room is built, so it costs nothing while playing.
const CELL = 0.14, X = 100, Y = 32, Z = 100, X0 = -7, Z0 = -7, REACH = 1.05;
const DIRS: [number, number, number][] = Array.from({ length: 22 }, (_, i) => {
  const y = 1 - (2 * (i + 0.5)) / 22, r = Math.sqrt(1 - y * y), a = i * 2.39996;
  return [Math.cos(a) * r, y, Math.sin(a) * r];
});

const STEPS: number[] = [];
for (let s = 0.24; s < REACH; s += 0.16) STEPS.push(s);

export class Shade {
  private grid = new Uint8Array(X * Y * Z);

  private put(x: number, y: number, z: number) {
    const i = Math.floor((x - X0) / CELL), j = Math.floor(y / CELL), k = Math.floor((z - Z0) / CELL);
    if (i >= 0 && i < X && j >= 0 && j < Y && k >= 0 && k < Z) this.grid[(k * Y + j) * X + i] = 1;
  }
  /** Mark the space a shape fills. */
  add(g: THREE.BufferGeometry) {
    const p = g.attributes.position.array, index = g.index!.array;
    for (let t = 0; t < index.length; t += 3) {
      const a = index[t] * 3, b = index[t + 1] * 3, c = index[t + 2] * 3;
      const ax = p[a], ay = p[a + 1], az = p[a + 2], ux = p[b] - ax, uy = p[b + 1] - ay, uz = p[b + 2] - az, vx = p[c] - ax, vy = p[c + 1] - ay, vz = p[c + 2] - az;
      const m = Math.min(200, Math.ceil(Math.sqrt(ux * ux + uy * uy + uz * uz) / CELL / 0.9)) || 1, n = Math.min(200, Math.ceil(Math.sqrt(vx * vx + vy * vy + vz * vz) / CELL / 0.9)) || 1;
      for (let i = 0; i <= m; i++) for (let j = 0; j <= n; j++) { const u = i / m, v = j / n; if (u + v > 1.001) break; this.put(ax + ux * u + vx * v, ay + uy * u + vy * v, az + uz * u + vz * v); }
    }
  }
  /** 1 = open to the light, lower = tucked away. This runs for every corner of every shape, so it is written for speed. */
  at(x: number, y: number, z: number, nx: number, ny: number, nz: number) {
    const grid = this.grid, ox = (x + nx * 0.04 - X0) / CELL, oy = (y + ny * 0.04) / CELL, oz = (z + nz * 0.04 - Z0) / CELL;
    let blocked = 0, total = 0;
    for (let d = 0; d < DIRS.length; d++) {
      const dir = DIRS[d], w = dir[0] * nx + dir[1] * ny + dir[2] * nz;
      if (w < 0.12) continue;
      total += w;
      const dx = dir[0] / CELL, dy = dir[1] / CELL, dz = dir[2] / CELL;
      for (let n = 0; n < STEPS.length; n++) {
        const s = STEPS[n], j = oy + dy * s, i = ox + dx * s, k = oz + dz * s;
        // under the floor, or in a filled cell
        if (j < 0 || (j < Y && i >= 0 && i < X && k >= 0 && k < Z && grid[((k | 0) * Y + (j | 0)) * X + (i | 0)] === 1)) { blocked += w * (1 - s / (REACH + 0.15)); break; }
      }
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

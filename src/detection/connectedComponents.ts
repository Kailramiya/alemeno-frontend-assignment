/**
 * Two-pass connected-component labelling on a binary buffer (1 = foreground).
 * Returns one label per pixel (0 = background) and a list of stats per label
 * (id, area, bounding box).
 */

export type ComponentStats = {
  label: number;
  area: number;
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
};

export type CCResult = {
  labels: Int32Array;
  components: ComponentStats[];
};

class UnionFind {
  parent: Int32Array;
  constructor(n: number) {
    this.parent = new Int32Array(n);
    for (let i = 0; i < n; i++) this.parent[i] = i;
  }
  find(x: number): number {
    let r = x;
    while (this.parent[r] !== r) r = this.parent[r];
    // path compression
    while (this.parent[x] !== r) {
      const next = this.parent[x];
      this.parent[x] = r;
      x = next;
    }
    return r;
  }
  union(a: number, b: number): void {
    const ra = this.find(a);
    const rb = this.find(b);
    if (ra !== rb) this.parent[ra] = rb;
  }
}

export function connectedComponents(
  binary: Uint8Array,
  width: number,
  height: number,
): CCResult {
  const labels = new Int32Array(binary.length);
  const uf = new UnionFind(Math.floor(binary.length / 4) + 16);
  let nextLabel = 1;

  // First pass: 8-connectivity scan.
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const idx = y * width + x;
      if (!binary[idx]) continue;
      // Examine NW, N, NE, W neighbours (all already labelled).
      const neigh: number[] = [];
      if (x > 0 && labels[idx - 1]) neigh.push(labels[idx - 1]);
      if (y > 0 && labels[idx - width]) neigh.push(labels[idx - width]);
      if (y > 0 && x > 0 && labels[idx - width - 1]) neigh.push(labels[idx - width - 1]);
      if (y > 0 && x < width - 1 && labels[idx - width + 1]) neigh.push(labels[idx - width + 1]);
      if (neigh.length === 0) {
        labels[idx] = nextLabel++;
      } else {
        let m = neigh[0];
        for (let i = 1; i < neigh.length; i++) if (neigh[i] < m) m = neigh[i];
        labels[idx] = m;
        for (const o of neigh) if (o !== m) uf.union(m, o);
      }
    }
  }

  // Second pass: resolve to root labels and compute stats.
  const stats = new Map<number, ComponentStats>();
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const idx = y * width + x;
      const lab = labels[idx];
      if (!lab) continue;
      const root = uf.find(lab);
      labels[idx] = root;
      let s = stats.get(root);
      if (!s) {
        s = { label: root, area: 0, minX: x, minY: y, maxX: x, maxY: y };
        stats.set(root, s);
      }
      s.area++;
      if (x < s.minX) s.minX = x;
      if (x > s.maxX) s.maxX = x;
      if (y < s.minY) s.minY = y;
      if (y > s.maxY) s.maxY = y;
    }
  }
  return { labels, components: Array.from(stats.values()) };
}

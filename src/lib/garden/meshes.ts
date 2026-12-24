type Vec3 = [number, number, number];

/** Which material a vertex uses; mirrored in the flower shader. */
const STEM = 0;
const LEAF = 1;
const PETAL = 2;
const CENTER = 3;

/** position(3), stem position(1), normal(3), uv(2), part(1) */
export const FLOWER_STRIDE = 10;

export type FlowerMesh = { vertices: Float32Array; indices: Uint16Array };

function rotateY([x, y, z]: Vec3, angle: number): Vec3 {
  const c = Math.cos(angle);
  const s = Math.sin(angle);

  return [x * c + z * s, y, z * c - x * s];
}

function createBuilder() {
  const vertices: number[] = [];
  const indices: number[] = [];

  /** Tessellates a surface over u in [-1, 1], v in [0, 1], with normals. */
  function surface(
    part: number,
    columns: number,
    rows: number,
    at: (u: number, v: number) => Vec3,
    stemAt: (v: number) => number = () => 1,
  ) {
    const first = vertices.length / FLOWER_STRIDE;
    const e = 0.01;

    for (let row = 0; row <= rows; row++) {
      for (let column = 0; column <= columns; column++) {
        const u = (column / columns) * 2 - 1;
        const v = row / rows;
        // Sample inside the edges, where narrow ends would have no slope.
        const cv = Math.min(0.96, Math.max(0.04, v));
        const [ax, ay, az] = at(u - e, cv);
        const [bx, by, bz] = at(u + e, cv);
        const [cx, cy, cz] = at(u, cv - e);
        const [dx, dy, dz] = at(u, cv + e);
        const [px, py, pz] = [bx - ax, by - ay, bz - az];
        const [qx, qy, qz] = [dx - cx, dy - cy, dz - cz];
        const normal = [qy * pz - qz * py, qz * px - qx * pz, qx * py - qy * px];
        const length = Math.hypot(...normal) || 1;

        vertices.push(
          ...at(u, v),
          stemAt(v),
          ...normal.map((n) => n / length),
          u,
          v,
          part,
        );
      }
    }

    for (let row = 0; row < rows; row++) {
      for (let column = 0; column < columns; column++) {
        const i = first + row * (columns + 1) + column;
        const j = i + columns + 1;

        indices.push(i, i + 1, j, i + 1, j + 1, j);
      }
    }
  }

  /** Stem and leaves, in metres around the curve the shader bends. */
  function stem(leaves: number) {
    surface(
      STEM,
      5,
      10,
      (u, v) => {
        const r = 0.0036 * (1 - v * 0.35);

        return [Math.cos(u * Math.PI) * r, 0, Math.sin(u * Math.PI) * r];
      },
      (v) => v,
    );

    for (let i = 0; i < leaves; i++) {
      const angle = i * 2.4 + 0.5;
      const length = 0.17 - i * 0.018;

      surface(
        LEAF,
        2,
        6,
        (u, v) =>
          rotateY(
            [
              u * 0.013 * Math.sin(Math.PI * Math.min(1, v * 0.92 + 0.08)),
              length * (v * 0.75 - v * v * 0.6) + Math.abs(u) * 0.004,
              length * v,
            ],
            angle,
          ),
        () => 0.25 + i * 0.13,
      );
    }
  }

  function dome(radius: number, height: number, y = 0) {
    surface(CENTER, 10, 4, (u, v) => {
      const r = Math.cos((v * Math.PI) / 2) * radius;

      return [
        Math.cos(u * Math.PI) * r,
        y + Math.sin((v * Math.PI) / 2) * height,
        -Math.sin(u * Math.PI) * r,
      ];
    });
  }

  function build(): FlowerMesh {
    return {
      vertices: new Float32Array(vertices),
      indices: new Uint16Array(indices),
    };
  }

  return { surface, stem, dome, build };
}

/** Repeatable per-petal irregularity in [-1, 1]. */
function wobble(i: number, salt: number) {
  const n = Math.sin(i * 127.1 + salt * 311.7) * 43758.5453;

  return (n - Math.floor(n)) * 2 - 1;
}

/** Eight broad, pleated petals with nibbled tips. */
export function cosmosMesh(): FlowerMesh {
  const mesh = createBuilder();

  mesh.stem(4);

  for (let i = 0; i < 8; i++) {
    const angle = (i / 8) * Math.PI * 2 + wobble(i, 1) * 0.07;
    const lift = 0.16 + wobble(i, 2) * 0.12;
    const size = 1 + wobble(i, 3) * 0.06;

    mesh.surface(PETAL, 8, 8, (u, v) => {
      const width = 0.4 * Math.pow(v, 0.62) * (1 - 0.22 * v * v * v);
      const reach =
        v * (1 - 0.13 * u * u * v + 0.035 * Math.cos(u * 9.4) * v * v);

      return rotateY(
        [
          u * width * size,
          lift * v * v +
            0.02 * Math.cos(u * 10) * v +
            0.05 * u * u * v +
            (i % 2) * 0.025,
          (0.08 + 0.94 * reach) * size,
        ],
        angle,
      );
    });
  }

  mesh.dome(0.17, 0.12, 0.02);

  return mesh.build();
}

/** Six wide crinkled petals in an open bowl. */
export function poppyMesh(): FlowerMesh {
  const mesh = createBuilder();

  mesh.stem(3);

  for (let i = 0; i < 6; i++) {
    const inner = i % 2;
    const angle = (i / 6) * Math.PI * 2 + wobble(i, 4) * 0.12;
    const open = 1.12 - inner * 0.22 + wobble(i, 5) * 0.08;

    mesh.surface(PETAL, 10, 8, (u, v) => {
      const width = 0.68 * Math.pow(Math.sin(Math.min(1, v * 0.8 + 0.02) * 1.72), 0.8);
      const curve = open * v;
      const ruffle = 0.045 * v * v * v * Math.sin(u * 11 + i * 2.1);
      const reach = 1 - 0.2 * u * u * v;

      return rotateY(
        [
          u * width,
          (1 - Math.cos(curve * 1.15)) * 0.85 * reach + u * u * 0.16 * v + ruffle,
          0.04 + Math.sin(curve) * 0.95 * reach - u * u * 0.1 * v + ruffle * 0.5,
        ],
        angle,
      );
    });
  }

  mesh.dome(0.15, 0.2, 0.02);

  return mesh.build();
}

/** Two rings of slim petals around a domed eye. */
export function daisyMesh(): FlowerMesh {
  const mesh = createBuilder();

  mesh.stem(3);

  for (let i = 0; i < 26; i++) {
    const ring = i % 2;
    const angle = (i / 26) * Math.PI * 2 + wobble(i, 6) * 0.05;
    const length = 0.74 + wobble(i, 7) * 0.07;
    const droop = 0.1 + wobble(i, 8) * 0.12 - ring * 0.06;

    mesh.surface(PETAL, 2, 5, (u, v) => {
      const width =
        0.1 * Math.pow(Math.sin(Math.PI * Math.min(0.97, 0.2 + v * 0.77)), 0.5);

      return rotateY(
        [
          u * width,
          0.05 + 0.12 * v - droop * v * v * 1.6 - Math.abs(u) * 0.02 + ring * 0.02,
          0.22 + length * v,
        ],
        angle,
      );
    });
  }

  mesh.dome(0.29, 0.17, 0.03);

  return mesh.build();
}

/** A tapering spike of small buds. */
export function lavenderMesh(): FlowerMesh {
  const mesh = createBuilder();
  const buds = 64;

  mesh.stem(3);

  for (let i = 0; i < buds; i++) {
    const t = i / buds;
    const angle = i * 2.39996;
    const whorl = Math.floor(t * 11) / 11;
    const y = (whorl * 0.75 + t * 0.25) * 3.6 - 0.5;
    const ring = 0.3 * (1 - t * 0.72);
    const size = 0.2 * (1 - t * 0.5) * (1 + wobble(i, 9) * 0.2);

    mesh.surface(PETAL, 4, 3, (u, v) => {
      const r = Math.sin(Math.PI * (0.08 + v * 0.86)) * size * 0.62;

      return rotateY(
        [
          Math.cos(u * Math.PI) * r,
          y + v * size * 1.5 - Math.sin(u * Math.PI) * r * 0.5,
          ring * 0.4 + v * size * 1.5 + Math.sin(u * Math.PI) * r,
        ],
        angle,
      );
    });
  }

  return mesh.build();
}

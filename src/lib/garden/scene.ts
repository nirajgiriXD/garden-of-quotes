import { createFollower } from "@/lib/garden/follower";
import {
  FLOWER_STRIDE,
  cosmosMesh,
  daisyMesh,
  lavenderMesh,
  poppyMesh,
} from "@/lib/garden/meshes";
import {
  easeInOut,
  labToLinearRgb,
  lerpTone,
  mapTone,
  type Tone,
  type ToneKey,
} from "@/lib/garden/moods";
import {
  FLOWER_FRAGMENT,
  FLOWER_VERTEX,
  GRASS_FRAGMENT,
  GRASS_VERTEX,
  LANDSCAPE_FRAGMENT,
  LENS_FRAGMENT,
  MOTE_FRAGMENT,
  MOTE_VERTEX,
  SCREEN_VERTEX,
} from "@/lib/garden/shaders";

export type GardenLook = { tone: Tone; night: number };

export type GardenScene = {
  /** Glides to a new look instead of jumping. */
  setLook: (look: GardenLook) => void;
  destroy: () => void;
};

const FADE_MS = 500;
/** Interface that sits in front of the garden and shields it. */
const COVERS = ".glass-panel, [role='dialog']";
const MAX_PIXELS = 2_300_000;
const MIN_QUALITY = 0.5;
const SLOW_FRAME_MS = 24;
/** Slower than this at the lowest quality, a still picture is kinder. */
const HOPELESS_FRAME_MS = 60;
/** Plant counts for a 16:9 window; other shapes scale with their width. */
const BLADES = 17_000;
const BLADE_SEGMENTS = 6;
const MOTES = 70;

const FLOWERS = [
  { mesh: cosmosMesh, count: 190, height: [0.62, 0.98], size: [0.052, 0.074], nod: 0.95 },
  { mesh: poppyMesh, count: 120, height: [0.5, 0.86], size: [0.05, 0.07], nod: 0.6 },
  { mesh: daisyMesh, count: 190, height: [0.42, 0.78], size: [0.042, 0.058], nod: 0.85 },
  { mesh: lavenderMesh, count: 150, height: [0.45, 0.76], size: [0.046, 0.062], nod: 0.1 },
] as const;

/** Small seeded generator, so the garden is planted the same on every visit. */
function seededRandom(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;

    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function compile(gl: WebGL2RenderingContext, vertex: string, fragment: string) {
  const program = gl.createProgram();

  for (const [type, source] of [
    [gl.VERTEX_SHADER, vertex],
    [gl.FRAGMENT_SHADER, fragment],
  ] as const) {
    const shader = gl.createShader(type);

    if (!shader) throw new Error("Could not create a shader");

    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);

    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
      throw new Error(gl.getShaderInfoLog(shader) ?? "Shader failed");
    }

    gl.deleteShader(shader);
  }

  gl.linkProgram(program);

  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    throw new Error(gl.getProgramInfoLog(program) ?? "Program failed");
  }

  const locations = new Map<string, WebGLUniformLocation | null>();

  return {
    program,
    uniform(name: string) {
      if (!locations.has(name)) {
        locations.set(name, gl.getUniformLocation(program, name));
      }

      return locations.get(name) ?? null;
    },
  };
}

type Program = ReturnType<typeof compile>;

/** Uploads floats and points attributes at them; sizes are in floats. */
function attributes(
  gl: WebGL2RenderingContext,
  data: Float32Array,
  firstLocation: number,
  sizes: number[],
  perInstance = false,
) {
  const stride = sizes.reduce((sum, size) => sum + size, 0);
  let offset = 0;

  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);

  sizes.forEach((size, i) => {
    const location = firstLocation + i;

    gl.enableVertexAttribArray(location);
    gl.vertexAttribPointer(location, size, gl.FLOAT, false, stride * 4, offset * 4);
    if (perInstance) gl.vertexAttribDivisor(location, 1);
    offset += size;
  });
}

function plantGarden(gl: WebGL2RenderingContext) {
  const random = seededRandom(7);
  const between = ([low, high]: readonly [number, number]) =>
    low + (high - low) * random();

  const grass = gl.createVertexArray();
  const blade: number[] = [];

  for (let i = 0; i < BLADE_SEGMENTS; i++) {
    blade.push(-1, i / BLADE_SEGMENTS, 1, i / BLADE_SEGMENTS);
  }
  blade.push(0, 1);

  gl.bindVertexArray(grass);
  attributes(gl, new Float32Array(blade), 0, [2]);
  attributes(
    gl,
    Float32Array.from({ length: BLADES * 2 * 8 }, (_, i) => {
      if (i % 8 === 0) return random() * 2 - 1;
      if (i % 8 === 4) return random() * Math.PI * 2;

      return random();
    }),
    1,
    [4, 4],
    true,
  );

  const flowers = FLOWERS.map(({ mesh, count, height, size, nod }, kind) => {
    const { vertices, indices } = mesh();
    const vao = gl.createVertexArray();
    const instances: number[] = [];

    // Each kind grows in loose drifts, with a few strays between them.
    const drifts = Array.from({ length: 9 }, () => ({
      x: random() * 2 - 1,
      z: 1 / (0.09 + random() * 0.38),
    }));

    for (let i = 0; i < count * 2; i++) {
      const drift = drifts[i % drifts.length];
      const stray = random() < 0.4;
      let x = stray ? random() * 2 - 1 : drift.x + (random() - 0.5) * 0.42;
      let z = stray
        ? 1 / (0.07 + random() * 0.42)
        : drift.z * (0.78 + random() * 0.5);

      // A few big soft blooms close to the lens, only near the edges.
      if (i % 37 === 5) {
        z = 1.25 + random() * 0.35;
        x = (random() < 0.5 ? -1 : 1) * (0.62 + random() * 0.38);
      }

      // Low growers fill the near ground, below the sight line.
      const low = i % 3 === 1;

      if (low) z = 1 / (0.36 + random() * 0.2);

      if (x < -1.05 || x > 1.05) x = random() * 2 - 1;

      instances.push(
        x,
        Math.max(1.25, z),
        between(height) * (low ? 0.5 + random() * 0.25 : 1),
        random(),
        between(size),
        random() * Math.PI * 2,
        random(),
      );
    }

    gl.bindVertexArray(vao);
    attributes(gl, vertices, 0, [3, 1, 3, 3]);
    attributes(gl, new Float32Array(instances), 4, [4, 3], true);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, indices, gl.STATIC_DRAW);

    if (vertices.length / FLOWER_STRIDE > 65_535) {
      throw new Error("Flower mesh is too detailed for 16-bit indices");
    }

    return { vao, kind, count, nod, indexCount: indices.length };
  });

  const motes = gl.createVertexArray();

  gl.bindVertexArray(motes);
  attributes(gl, Float32Array.from({ length: MOTES * 4 }, random), 0, [4]);
  gl.bindVertexArray(null);

  return { grass, flowers, motes, empty: gl.createVertexArray() };
}

function createTargets(gl: WebGL2RenderingContext, width: number, height: number) {
  const samples = Math.min(4, gl.getParameter(gl.MAX_SAMPLES) as number);
  const scene = gl.createFramebuffer();
  const color = gl.createRenderbuffer();
  const depth = gl.createRenderbuffer();
  const resolved = gl.createFramebuffer();
  const texture = gl.createTexture();

  gl.bindFramebuffer(gl.FRAMEBUFFER, scene);
  gl.bindRenderbuffer(gl.RENDERBUFFER, color);
  gl.renderbufferStorageMultisample(gl.RENDERBUFFER, samples, gl.RGBA8, width, height);
  gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, color);
  gl.bindRenderbuffer(gl.RENDERBUFFER, depth);
  gl.renderbufferStorageMultisample(gl.RENDERBUFFER, samples, gl.DEPTH_COMPONENT24, width, height);
  gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, depth);

  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, width, height);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.bindFramebuffer(gl.FRAMEBUFFER, resolved);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0);

  return {
    scene,
    resolved,
    texture,
    dispose() {
      gl.deleteFramebuffer(scene);
      gl.deleteFramebuffer(resolved);
      gl.deleteRenderbuffer(color);
      gl.deleteRenderbuffer(depth);
      gl.deleteTexture(texture);
    },
  };
}

function createResources(gl: WebGL2RenderingContext) {
  return {
    garden: plantGarden(gl),
    landscape: compile(gl, SCREEN_VERTEX, LANDSCAPE_FRAGMENT),
    grass: compile(gl, GRASS_VERTEX, GRASS_FRAGMENT),
    flower: compile(gl, FLOWER_VERTEX, FLOWER_FRAGMENT),
    lens: compile(gl, SCREEN_VERTEX, LENS_FRAGMENT),
    mote: compile(gl, MOTE_VERTEX, MOTE_FRAGMENT),
  };
}

const uniformName = (key: ToneKey) => `u${key[0].toUpperCase()}${key.slice(1)}`;

/** Returns `null` when WebGL 2 is missing, leaving the plain CSS sky. */
export function createGardenScene(
  canvas: HTMLCanvasElement,
  initial: GardenLook,
  options: { still: boolean; onReady: () => void },
): GardenScene | null {
  const context = canvas.getContext("webgl2", {
    alpha: false,
    antialias: false,
    depth: false,
    powerPreference: "low-power",
  });

  if (!context) return null;

  const gl = context;
  let resources = createResources(gl);
  let targets: ReturnType<typeof createTargets> | null = null;

  let still = options.still;
  let look = initial;
  let fade: { from: GardenLook; to: GardenLook; start: number } | null = null;
  let frame = 0;
  let last = 0;
  let time = 40;
  let quality = 1;
  let slowness = 0;
  let ready = false;

  const follower = createFollower();
  const gust = { x: 0, z: 0 };
  let camera = 0;
  let touch = { x: 0, y: 0 };

  function resize() {
    const { clientWidth, clientHeight } = canvas;

    if (clientWidth === 0 || clientHeight === 0) return false;

    const ratio = Math.min(
      window.devicePixelRatio || 1,
      2,
      Math.sqrt(MAX_PIXELS / (clientWidth * clientHeight)),
    );
    const width = Math.max(1, Math.round(clientWidth * ratio * quality));
    const height = Math.max(1, Math.round(clientHeight * ratio * quality));

    if (!targets || canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
      targets?.dispose();
      targets = createTargets(gl, width, height);
    }

    return true;
  }

  /** Turns the trailing pointer into a faint breeze and a slight parallax. */
  function stepPointer(now: number, dt: number) {
    follower.step(now, dt);

    const { x, vx, vy, strength } = follower.state;
    const breeze = (speed: number) =>
      Math.tanh(speed * strength * 0.3) * 0.07;

    gust.x = breeze(vx);
    gust.z = breeze(vy) * 0.4;
    camera = x * strength * 0.01;
  }

  function draw() {
    if (!targets) return;

    const { width, height } = canvas;
    const aspect = width / height;
    const { garden, landscape, grass, flower, lens, mote } = resources;
    const colors = mapTone((key) => labToLinearRgb(look.tone[key]));
    const crowd = Math.min(2, Math.max(0.35, aspect / 1.78));

    const activate = ({ program, uniform }: Program) => {
      gl.useProgram(program);
      gl.uniform1f(uniform("uTime"), time);
      gl.uniform1f(uniform("uAspect"), aspect);
      gl.uniform1f(uniform("uPixel"), 2 / (height * 2.4));
      gl.uniform1f(uniform("uCamera"), camera);
      gl.uniform1f(uniform("uNight"), look.night);
      gl.uniform1f(uniform("uWind"), still ? 0.35 : 1);
      gl.uniform2f(uniform("uGust"), gust.x, gust.z);
      gl.uniform3f(uniform("uPointer"), follower.state.x, follower.state.y, follower.state.strength);

      for (const key of Object.keys(colors) as ToneKey[]) {
        gl.uniform3fv(uniform(uniformName(key)), colors[key]);
      }
    };

    gl.viewport(0, 0, width, height);
    gl.bindFramebuffer(gl.FRAMEBUFFER, targets.scene);
    gl.disable(gl.BLEND);
    gl.depthMask(true);
    gl.clear(gl.DEPTH_BUFFER_BIT);

    // Plants first: the depth test then spares the sky most of its work.
    gl.enable(gl.DEPTH_TEST);
    gl.depthFunc(gl.LEQUAL);

    activate(flower);
    for (const { vao, kind, count, nod, indexCount } of garden.flowers) {
      gl.bindVertexArray(vao);
      gl.uniform1i(flower.uniform("uKind"), kind);
      gl.uniform1f(flower.uniform("uNod"), nod);
      gl.drawElementsInstanced(
        gl.TRIANGLES,
        indexCount,
        gl.UNSIGNED_SHORT,
        0,
        Math.round(count * crowd),
      );
    }

    activate(grass);
    gl.bindVertexArray(garden.grass);
    gl.drawArraysInstanced(
      gl.TRIANGLE_STRIP,
      0,
      BLADE_SEGMENTS * 2 + 1,
      Math.round(BLADES * crowd),
    );

    activate(landscape);
    gl.bindVertexArray(garden.empty);
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, targets.scene);
    gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, targets.resolved);
    gl.blitFramebuffer(
      0, 0, width, height,
      0, 0, width, height,
      gl.COLOR_BUFFER_BIT, gl.NEAREST,
    );

    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.disable(gl.DEPTH_TEST);

    activate(lens);
    gl.bindTexture(gl.TEXTURE_2D, targets.texture);
    gl.uniform1i(lens.uniform("uScene"), 0);
    gl.uniform2f(lens.uniform("uTexel"), 1 / width, 1 / height);
    gl.uniform1f(lens.uniform("uBlur"), height * 0.016);
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    activate(mote);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE);
    gl.bindVertexArray(garden.motes);
    gl.drawArrays(gl.POINTS, 0, MOTES);
    gl.bindVertexArray(null);
  }

  /** Drops resolution on machines that cannot keep up, then motion too. */
  function adapt(elapsed: number) {
    if (elapsed > 1000) return; // a paused tab, not a slow one

    slowness += (elapsed - slowness) * 0.03;

    if (slowness > SLOW_FRAME_MS && quality > MIN_QUALITY) {
      quality = Math.max(MIN_QUALITY, quality * 0.8);
      slowness = 0;
    } else if (slowness > HOPELESS_FRAME_MS) {
      still = true;
    }
  }

  function tick(now: number) {
    frame = 0;

    const elapsed = last ? now - last : 16;
    const dt = Math.min(0.05, elapsed / 1000);

    last = now;

    if (fade) {
      const t = Math.min(1, Math.max(0, (now - fade.start) / FADE_MS));
      const eased = easeInOut(t);

      look = {
        tone: lerpTone(fade.from.tone, fade.to.tone, eased),
        night: fade.from.night + (fade.to.night - fade.from.night) * eased,
      };
      if (t === 1) fade = null;
    }

    if (!still) {
      time += dt;
      stepPointer(now, dt);
      adapt(elapsed);
    }

    if (resize()) {
      draw();

      if (!ready) {
        ready = true;
        options.onReady();
      }
    }

    if (!still || fade) schedule();
  }

  function schedule() {
    if (!frame && !gl.isContextLost()) frame = requestAnimationFrame(tick);
  }

  const onPointerGone = () => {
    if (!still) follower.send({ ...touch, near: 0 }, performance.now());
  };
  const onPointerMove = (event: PointerEvent) => {
    // Over the card or a popup the pointer is reading, not touching the garden.
    if (event.target instanceof Element && event.target.closest(COVERS)) {
      onPointerGone();
      return;
    }

    const half = window.innerHeight / 2;

    touch = {
      x: (event.clientX - window.innerWidth / 2) / half,
      y: 1 - event.clientY / half,
    };
    if (!still) follower.send({ ...touch, near: 1 }, performance.now());
  };
  const onPointerUp = (event: PointerEvent) => {
    if (event.pointerType !== "mouse") onPointerGone();
  };
  const onContextLost = (event: Event) => {
    event.preventDefault();
    cancelAnimationFrame(frame);
    frame = 0;
  };
  const onContextRestored = () => {
    resources = createResources(gl);
    targets = null;
    schedule();
  };

  const listeners = new AbortController();
  const { signal } = listeners;

  canvas.addEventListener("webglcontextlost", onContextLost, { signal });
  canvas.addEventListener("webglcontextrestored", onContextRestored, { signal });
  window.addEventListener("resize", schedule, { signal });

  if (!still) {
    window.addEventListener("pointermove", onPointerMove, { signal, passive: true });
    window.addEventListener("pointerup", onPointerUp, { signal });
    window.addEventListener("pointercancel", onPointerGone, { signal });
    window.addEventListener("blur", onPointerGone, { signal });
    document.documentElement.addEventListener("pointerleave", onPointerGone, { signal });
  }

  schedule();

  return {
    setLook(to) {
      fade = { from: look, to, start: performance.now() };
      schedule();
    },
    destroy() {
      cancelAnimationFrame(frame);
      listeners.abort();
      targets?.dispose();
      for (const { program } of [
        resources.landscape,
        resources.grass,
        resources.flower,
        resources.lens,
        resources.mote,
      ]) {
        gl.deleteProgram(program);
      }
    },
  };
}

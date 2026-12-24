/**
 * The meadow is a real 3D field seen by a low camera: +x right, +y up, +z away.
 * Colours are linear light, stored as square roots to spare the dark tones.
 * Scene alpha carries signed defocus, which the lens pass turns into blur.
 */
const COMMON = /* glsl */ `#version 300 es
precision highp float;

uniform float uTime;
uniform float uAspect;
uniform float uPixel;
uniform float uCamera;
uniform float uNight;
uniform vec3 uSkyTop;
uniform vec3 uSkyLow;
uniform vec3 uSun;
uniform vec3 uHaze;
uniform vec3 uGrassRoot;
uniform vec3 uGrassTip;
uniform vec3 uPetalA;
uniform vec3 uPetalB;
uniform vec3 uPetalC;

const float CAMERA_HEIGHT = 0.95;
const float FOCAL = 2.4;
const float HORIZON = 0.04;
const vec3 SUN_DIRECTION = vec3(0.56, 0.42, 0.71);

float hash(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(hash(i), hash(i + vec2(1, 0)), f.x),
    mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x),
    f.y);
}

float fbm(vec2 p) {
  float sum = 0.0;
  float gain = 0.5;
  for (int i = 0; i < 5; i++) {
    sum += noise(p) * gain;
    p = mat2(1.6, 1.2, -1.2, 1.6) * p + 7.3;
    gain *= 0.5;
  }
  return sum;
}

vec2 sunPosition() {
  return vec2(0.66 * uAspect, 0.56);
}

/** Signed defocus: negative behind the focal plane, positive in front. */
float defocus(float z) {
  float blur = 1.0 / z - 1.0 / 2.9;
  blur = sign(blur) * max(abs(blur) - 0.035, 0.0); // a little depth stays crisp
  return clamp(blur * (blur > 0.0 ? 1.5 : 2.6), -1.0, 1.0) * 0.5 + 0.5;
}

vec3 addHaze(vec3 color, float z) {
  return mix(color, uHaze, 1.0 - exp(-max(z - 3.0, 0.0) * 0.05));
}
`;

const PLANT = /* glsl */ `
uniform vec3 uPointer; // x, y in half-screen-heights, z = strength
uniform vec2 uGust;
uniform float uWind;

vec4 project(vec3 p) {
  float near = 0.3;
  float far = 60.0;
  return vec4(
    (p.x - uCamera) * FOCAL / uAspect,
    (p.y - CAMERA_HEIGHT) * FOCAL + HORIZON * p.z,
    p.z * (far + near) / (far - near) - 2.0 * far * near / (far - near),
    p.z);
}

/** Gusts swell and fade slowly, reaching grass and flowers together. */
float gustAt(vec2 root) {
  float g = noise(root * 0.42 - uTime * vec2(0.36, 0.07));
  return smoothstep(0.12, 0.95, g) * uWind;
}

/** How far a plant leans, as an angle along x and z. */
vec2 bendAt(vec2 root, float height, float phase, float gust) {
  float flutter = sin(uTime * (0.7 + phase * 0.5) + phase * 40.0 + root.x * 1.7)
    + 0.45 * sin(uTime * (1.4 + phase * 0.4) + phase * 91.0);
  float sway = cos(uTime * (0.55 + phase * 0.4) + phase * 63.0);
  vec2 bend = vec2(0.045 + 0.14 * gust, 0.04 * gust) * uWind;
  bend += vec2(flutter * 0.019, sway * 0.017) * (0.45 + gust) * uWind;

  vec2 middle = vec2(
    (root.x - uCamera) * FOCAL / root.y,
    (height * 0.75 - CAMERA_HEIGHT) * FOCAL / root.y + HORIZON);
  vec2 away = middle - uPointer.xy;
  float d2 = dot(away, away);
  float touch = exp(-d2 / 0.10) * uPointer.z;
  // Rolls through upright as the pointer passes, instead of flipping sides.
  bend.x += away.x / sqrt(away.x * away.x + 0.03) * touch * 0.17;
  bend.y += touch * 0.055;
  bend += uGust * exp(-d2 / 0.22);
  return bend;
}

/** A point at fraction s along a stem of the given height and lean. */
vec3 alongStem(vec2 root, float height, vec2 bend, float s) {
  float angle = min(length(bend), 1.5) + 1e-4;
  vec2 direction = bend / length(bend + 1e-5);
  float half_ = angle * s * 0.5;
  return vec3(
    root.x + direction.x * sin(half_) * s * height,
    cos(half_) * s * height,
    root.y + direction.y * sin(half_) * s * height);
}
`;

const FRAGMENT_OUT = /* glsl */ `
out vec4 outColor;
void writeScene(vec3 color, float focus) {
  outColor = vec4(sqrt(clamp(color, 0.0, 1.0)), focus);
}
`;

export const SCREEN_VERTEX = /* glsl */ `#version 300 es
out vec2 vUv;
void main() {
  vUv = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2);
  gl_Position = vec4(vUv * 2.0 - 1.0, 1.0, 1.0);
}`;

export const LANDSCAPE_FRAGMENT = /* glsl */ `${COMMON}${FRAGMENT_OUT}
in vec2 vUv;

vec3 sky(vec2 p, float h) {
  vec3 color = mix(uSkyLow, uSkyTop, pow(clamp(h / 0.96, 0.0, 1.0), 0.62));
  float d = length(p - sunPosition());

  // High, thin cloud flattening towards the horizon.
  vec2 q = vec2(p.x + uTime * 0.006, h * 1.5) / (h + 0.32);
  float body = fbm(q * vec2(0.95, 1.5) + 3.1 + uTime * 0.004);
  float cover = smoothstep(0.42, 0.82, body) * smoothstep(0.0, 0.3, h);
  float thin = fbm(q * vec2(1.0, 1.5) + vec2(3.16, 3.18) + uTime * 0.004);
  vec3 lit = mix(uSkyLow, vec3(1.0), mix(0.55, 0.05, uNight)) * mix(vec3(1.0), uSun, 0.35);
  vec3 shade = mix(uSkyLow, uSkyTop, 0.45);
  float light = clamp(0.62 + (body - thin) * 5.0, 0.0, 1.0);
  color = mix(color, mix(shade, lit, light), cover * mix(0.72, 0.4, uNight));

  color += uSun * (0.34 * exp(-d * 1.9) + 0.4 * exp(-d * d * 14.0)) * mix(1.0, 0.45, uNight);
  color += uSun * smoothstep(0.075, 0.05, d) * mix(0.7, 0.75, uNight);
  return color;
}

void main() {
  vec2 p = (vUv * 2.0 - 1.0) * vec2(uAspect, 1.0);
  float h = p.y - HORIZON;
  vec3 color;
  float focus = defocus(60.0);

  if (h > 0.0) {
    color = sky(p, h);
  } else {
    float z = CAMERA_HEIGHT * FOCAL / max(-h, 0.02);
    vec2 ground = vec2(p.x * z / FOCAL + uCamera, z);
    float mottled = fbm(ground * vec2(1.6, 0.7));
    color = mix(uGrassRoot, uGrassTip, 0.12 + mottled * 0.6);

    // Drifts of flowers too far away to model.
    float drift = smoothstep(0.52, 0.7, noise(ground * vec2(0.35, 0.22) + 4.0));
    float speck = smoothstep(0.62, 0.8, noise(ground * vec2(9.0, 3.0)));
    vec3 petal = mix(uPetalA, uPetalC, step(0.5, noise(ground * 0.3 + 11.0)));
    color = mix(color, petal, drift * speck * 0.65 * smoothstep(7.0, 14.0, z));
    color *= mix(0.4, 0.95, smoothstep(2.0, 16.0, z));
    color = addHaze(color, z);
    focus = defocus(z);
  }

  // Far woodland, each row nearer, darker and less hazy.
  for (int i = 0; i < 3; i++) {
    float row = float(i);
    float x = (p.x + uCamera * (0.02 + row * 0.03)) * (1.0 + row * 0.35) + row * 17.0;
    float hill = noise(vec2(x * 0.8, row)) * (0.17 - row * 0.05);
    float crown = fbm(vec2(x * (5.0 + row * 2.0), row * 5.0 + 2.0)) * (0.05 + row * 0.028);
    float top = 0.10 - row * 0.045 + hill + crown;
    float inside = smoothstep(0.012, -0.012, h - top) * smoothstep(-0.03, 0.06, h);
    float leaf = fbm(vec2(x * 16.0, h * 26.0 + row * 3.0));
    vec3 tree = mix(uGrassRoot, uGrassTip, 0.1 + 0.45 * leaf * smoothstep(-0.12, 0.0, h - top));
    float glow = exp(-abs(p.x - sunPosition().x) * 1.4);
    vec3 far = uHaze + uSun * glow * 0.12;
    color = mix(color, mix(far, tree, 0.16 + row * 0.2), inside);
  }

  writeScene(color, focus);
}`;

export const GRASS_VERTEX = /* glsl */ `${COMMON}${PLANT}
layout(location = 0) in vec2 aBlade; // side, height fraction
layout(location = 1) in vec4 aPlace; // across, depth, height, phase
layout(location = 2) in vec4 aLook;  // lean direction, lean, width, tint
out vec4 vBlade;
out vec3 vLight;

void main() {
  float z = 1.0 / mix(1.0 / 1.15, 1.0 / 34.0, pow(aPlace.y, 0.62));
  vec2 root = vec2(aPlace.x * (z * uAspect / FOCAL * 1.12 + 0.2), z);
  float clump = noise(root * 0.9 + 20.0);
  float height = (0.26 + 0.30 * aPlace.z) * (0.62 + 0.75 * clump);
  float gust = gustAt(root);
  vec2 lean = vec2(cos(aLook.x), sin(aLook.x)) * (0.12 + 0.95 * aLook.y * aLook.y);
  // Blades near the lens cover more of the screen for the same bend, so they
  // give less, which keeps the grass in step with the flowers.
  float give = mix(0.5, 0.75, smoothstep(1.2, 3.2, z));
  vec2 bend = lean + bendAt(root, height, aPlace.w, gust) * give;
  float s = aBlade.y;
  vec3 p = alongStem(root, height, bend, s);
  // Tips keep curling, so blades arc rather than tilt.
  p.y -= height * dot(bend, bend) * s * s * s * 0.12;

  float width = (0.0022 + 0.0034 * aLook.z) * (1.0 - 0.92 * pow(s, 1.6));
  width = max(width, 0.55 * uPixel * z * (1.0 - 0.6 * s));
  p.x += aBlade.x * width;
  p.z += aBlade.x * width * 0.4 * sin(aLook.x * 3.0);

  gl_Position = project(p);
  float screenX = gl_Position.x / gl_Position.w * uAspect;
  float glow = exp(-abs(screenX - sunPosition().x) * 0.9);
  vBlade = vec4(aBlade, z, aLook.w);
  vLight = vec3(glow, gust, clump);
}`;

export const GRASS_FRAGMENT = /* glsl */ `${COMMON}${FRAGMENT_OUT}
in vec4 vBlade;
in vec3 vLight;

void main() {
  float s = vBlade.y;
  float tint = vBlade.w;
  vec3 color = mix(uGrassRoot, uGrassTip, smoothstep(0.0, 0.95, s) * (0.55 + 0.45 * fract(tint * 7.0)));
  color *= 0.72 + 0.5 * fract(tint * 13.0);
  color = mix(color, color * vec3(1.3, 1.08, 0.55), fract(tint * 29.0) * 0.6);
  float dry = smoothstep(0.93, 0.95, tint);
  color = mix(color, vec3(0.42, 0.33, 0.16) * dot(uGrassTip, vec3(1.0)), dry * 0.8);

  // Dark at the crowded base, creased down the middle.
  color *= mix(0.12, 1.0, smoothstep(0.0, 0.8, s));
  color *= 1.0 + 0.16 * sign(vBlade.x) - 0.2 * smoothstep(0.3, 0.0, abs(vBlade.x));

  // Sunlight glowing through the blade from behind.
  color += color * uSun * s * s * (0.35 + 1.9 * vLight.x);
  color += uSun * uGrassTip * vLight.y * s * 0.12;

  writeScene(addHaze(color, vBlade.z), defocus(vBlade.z));
}`;

export const FLOWER_VERTEX = /* glsl */ `${COMMON}${PLANT}
layout(location = 0) in vec3 aPosition;
layout(location = 1) in float aStem;
layout(location = 2) in vec3 aNormal;
layout(location = 3) in vec3 aSurface; // u, v, part
layout(location = 4) in vec4 aPlace;   // across, depth, height, phase
layout(location = 5) in vec3 aLook;    // head size, spin, tint
uniform float uNod;
out vec3 vSurface;
out vec3 vNormal;
out vec4 vInfo;
out float vHead;

vec3 lean(vec3 p, vec2 direction, float angle) {
  float along = dot(p.xz, direction);
  vec2 across = p.xz - along * direction;
  float c = cos(angle);
  float s = sin(angle);
  return vec3(0.0, p.y * c - along * s, 0.0)
    + (vec3(direction.x, 0.0, direction.y) * (along * c + p.y * s))
    + vec3(across.x, 0.0, across.y);
}

vec3 orient(vec3 p, vec2 bend) {
  float c = cos(aLook.y);
  float s = sin(aLook.y);
  p.xz = mat2(c, s, -s, c) * p.xz;
  float side = (fract(aLook.z * 17.0) - 0.5) * 2.0;
  p = lean(p, normalize(vec2(side, -1.0)), uNod * (0.7 + 0.6 * fract(aLook.z * 31.0)));
  return lean(p, bend / length(bend + 1e-5), length(bend) * 0.8);
}

void main() {
  float z = aPlace.y;
  vec2 root = vec2(aPlace.x * (z * uAspect / FOCAL * 1.05 + 0.1), z);
  float gust = gustAt(root);
  vec2 natural = vec2(cos(aLook.y), sin(aLook.y)) * 0.16;
  vec2 bend = natural + bendAt(root, aPlace.z, aPlace.w, gust) * 0.9;
  vec3 p = alongStem(root, aPlace.z, bend, aStem);
  vec3 normal = aNormal;

  if (aSurface.z > 1.5) {
    p += orient(aPosition * aLook.x, bend);
    normal = orient(aNormal, bend);
  } else if (aSurface.z > 0.5) {
    p += aPosition;
  } else {
    p += aPosition * max(1.0, 0.8 * uPixel * z / 0.0036);
    normal = normalize(aPosition + 1e-6);
  }

  gl_Position = project(p);
  float screenX = gl_Position.x / gl_Position.w * uAspect;
  vSurface = aSurface;
  vNormal = normal;
  vInfo = vec4(z, aLook.z, exp(-abs(screenX - sunPosition().x) * 0.9), aStem);
  vHead = aPosition.y;
}`;

export const FLOWER_FRAGMENT = /* glsl */ `${COMMON}${FRAGMENT_OUT}
in vec3 vSurface;
in vec3 vNormal;
in vec4 vInfo;
in float vHead;
uniform int uKind; // 0 cosmos, 1 poppy, 2 daisy, 3 lavender

void main() {
  float u = vSurface.x;
  float v = vSurface.y;
  float tint = vInfo.y;
  float backlight = vInfo.z;
  vec3 normal = normalize(vNormal);
  if (normal.z > 0.0) normal = -normal; // face the camera
  float diffuse = max(dot(normal, normalize(vec3(-0.3, 0.8, -0.5))), 0.0);
  float through = max(dot(-normal, SUN_DIRECTION), 0.0);
  vec3 ambient = mix(uSkyLow * 0.55 + 0.1, uSkyTop * 0.4 + 0.45, normal.y * 0.5 + 0.5);
  ambient = mix(ambient, vec3(0.62, 0.68, 0.85), uNight);
  vec3 color;

  if (vSurface.z < 1.5) {
    color = mix(uGrassRoot, uGrassTip, 0.25 + 0.4 * vInfo.w);
    color *= mix(0.25, 1.0, smoothstep(0.1, 0.8, vInfo.w));
    color *= 0.65 + 0.55 * diffuse + uSun * (0.4 + backlight) * through;
    if (vSurface.z > 0.5) color *= 1.0 - 0.3 * smoothstep(0.25, 0.0, abs(u));
  } else if (vSurface.z < 2.5) {
    vec3 petal = uKind == 0 ? uPetalA : uKind == 1 ? uPetalB : uPetalC;
    if (uKind == 0) petal = mix(petal, vec3(0.92, 0.88, 0.86) * mix(1.0, 0.4, uNight), step(0.72, tint) * 0.75);
    if (uKind == 2) petal = mix(vec3(0.86, 0.85, 0.80) * mix(1.0, 0.36, uNight), petal, 0.07);
    petal *= 0.82 + 0.36 * fract(tint * 11.0);

    float veins = noise(vec2(u * 11.0 + tint * 50.0, v * 1.6));
    float fine = noise(vec2(u * 34.0 + tint * 90.0, v * 3.0));
    petal *= 0.80 + 0.26 * veins + 0.14 * fine;
    if (uKind == 0) petal = mix(petal * petal * 0.9, petal, smoothstep(0.0, 0.55, v));
    if (uKind == 1) petal *= (0.62 + 0.5 * veins) * mix(1.0, 0.72, smoothstep(0.35, 0.0, abs(u)) * v);
    if (uKind == 1) petal *= mix(0.05, 1.0, smoothstep(0.12, 0.34, v + 0.05 * veins));
    if (uKind == 2) petal *= mix(0.6, 1.0, smoothstep(0.0, 0.4, v));
    if (uKind == 3) petal *= mix(0.45, 1.25, v);

    float shade = 0.55 + 0.45 * smoothstep(0.0, 0.7, v);
    color = petal * (ambient * shade + uSun * (0.42 * diffuse + (0.35 + 0.7 * backlight) * through));
  } else {
    float grain = noise(vec2(u * 26.0, v * 11.0) + tint * 40.0);
    vec3 eye = uKind == 1 ? vec3(0.03, 0.035, 0.02) : mix(vec3(0.42, 0.17, 0.015), vec3(0.86, 0.52, 0.04), grain);
    eye *= mix(1.0, 0.4, uNight);
    color = eye * (0.45 + 0.4 * v + 0.6 * diffuse);
  }

  writeScene(addHaze(color, vInfo.x), defocus(vInfo.x));
}`;

/** Lens pass: gathers defocused neighbours into bokeh, then grades. */
export const LENS_FRAGMENT = /* glsl */ `${COMMON}
in vec2 vUv;
out vec4 outColor;
uniform sampler2D uScene;
uniform vec2 uTexel;
uniform float uBlur;

const int TAPS = 44;

void main() {
  vec4 center = texture(uScene, vUv);
  float focus = center.a * 2.0 - 1.0;
  float size = abs(focus) * uBlur;
  vec3 sum = center.rgb * center.rgb;
  float total = 1.0;

  for (int i = 1; i <= TAPS; i++) {
    float radius = sqrt(float(i) / float(TAPS)) * uBlur;
    float angle = float(i) * 2.39996;
    vec4 tap = texture(uScene, vUv + vec2(cos(angle), sin(angle)) * radius * uTexel);
    float tapFocus = tap.a * 2.0 - 1.0;
    float tapSize = abs(tapFocus) * uBlur;
    // Things behind this pixel may not bleed over it when it is sharp.
    if (tapFocus < focus) tapSize = min(tapSize, size * 2.0);
    float covers = smoothstep(radius - 1.2, radius + 1.2, tapSize);
    sum += mix(sum / total, tap.rgb * tap.rgb, covers);
    total += 1.0;
  }

  vec3 color = sum / total;
  vec2 p = (vUv * 2.0 - 1.0) * vec2(uAspect, 1.0);
  float flare = length(p - sunPosition());
  color += uSun * 0.10 * exp(-flare * 1.3) * mix(1.0, 0.35, uNight);

  color = pow(color, vec3(1.0 / 2.2));
  color = mix(color, color * color * (3.0 - 2.0 * color), 0.35);
  vec2 edge = vUv - 0.5;
  color *= 1.0 - dot(edge, edge) * 0.42;
  color += (hash(gl_FragCoord.xy * 0.013 + fract(uTime) * 3.0) - 0.5) * 0.018;
  outColor = vec4(color, 1.0);
}`;

/** Drifting pollen by day, fireflies by night. */
export const MOTE_VERTEX = /* glsl */ `${COMMON}
layout(location = 0) in vec4 aMote;
uniform float uWind;
uniform vec2 uGust;
out float vGlow;

void main() {
  float speed = 0.012 + 0.03 * aMote.z;
  float x = fract(aMote.x + uTime * speed * mix(1.0, 0.25, uNight) + 0.02 * sin(uTime * 0.5 + aMote.w * 40.0));
  float y = aMote.y + 0.05 * sin(uTime * (0.3 + aMote.z * 0.5) + aMote.w * 60.0);
  vec2 p = vec2(x * 2.2 - 1.1, mix(-0.95, 0.35, y)) + uGust * 0.03 * aMote.z;
  float blink = smoothstep(0.1, 1.0, sin(uTime * (0.7 + aMote.z) + aMote.w * 80.0));
  vGlow = mix(0.10 + 0.22 * aMote.w, blink * 0.95, uNight);
  gl_Position = vec4(p, 0.0, 1.0);
  gl_PointSize = mix(2.0 + 7.0 * aMote.z * aMote.z, 7.0 + 9.0 * aMote.z, uNight) / (uPixel * 1080.0);
}`;

export const MOTE_FRAGMENT = /* glsl */ `${COMMON}
in float vGlow;
out vec4 outColor;

void main() {
  float d = length(gl_PointCoord - 0.5) * 2.0;
  float disc = mix(smoothstep(1.0, 0.55, d), exp(-d * d * 7.0) + smoothstep(0.28, 0.1, d) * 0.6, uNight);
  vec3 color = mix(sqrt(uSun), vec3(0.95, 0.9, 0.42), uNight);
  outColor = vec4(color * disc * vGlow * smoothstep(1.0, 0.8, d), 1.0);
}`;

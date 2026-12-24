/** A colour as [lightness, a, b] in OKLab, where blends stay clean. */
export type Lab = [number, number, number];

const TONE_KEYS = [
  "skyTop",
  "skyLow",
  "sun",
  "haze",
  "grassRoot",
  "grassTip",
  "petalA",
  "petalB",
  "petalC",
] as const;

export type ToneKey = (typeof TONE_KEYS)[number];
export type Tone = Record<ToneKey, Lab>;

function toLinear(channel: number) {
  return channel <= 0.04045
    ? channel / 12.92
    : ((channel + 0.055) / 1.055) ** 2.4;
}

export function hexToLab(hex: string): Lab {
  const value = parseInt(hex.slice(1), 16);
  const r = toLinear(((value >> 16) & 255) / 255);
  const g = toLinear(((value >> 8) & 255) / 255);
  const b = toLinear((value & 255) / 255);
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);

  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ];
}

/** Linear-light RGB, ready to hand to a shader. */
export function labToLinearRgb([L, a, b]: Lab): Lab {
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;

  return [
    Math.max(0, 4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s),
    Math.max(0, -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s),
    Math.max(0, -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s),
  ];
}

export function mapTone(fn: (key: ToneKey) => Lab): Tone {
  return Object.fromEntries(TONE_KEYS.map((key) => [key, fn(key)])) as Tone;
}

function tone(...hexes: string[]): Tone {
  return mapTone((key) => hexToLab(hexes[TONE_KEYS.indexOf(key)]));
}

// Order: skyTop, skyLow, sun, haze, grassRoot, grassTip, petalA, petalB, petalC
const DEFAULT_TONE = tone(
  "#5b9bd0", "#d6e6ea", "#ffe9bd", "#b9ccc4", "#1f3618", "#7f9a4c",
  "#e77fa8", "#e0503c", "#8f7bd0",
);

const TONES: Record<string, Tone> = {
  // Violet dusk
  wisdom: tone(
    "#6a6bb0", "#e3cfe0", "#ffd9c4", "#b7a9c9", "#1f3328", "#7f9a5c",
    "#b48be0", "#7a4fb8", "#7f74e0",
  ),
  // Golden sunrise
  motivation: tone(
    "#6d9cc4", "#ffd9a0", "#ffc266", "#e0b98a", "#2c3a12", "#a8a03c",
    "#ff9a4d", "#f0532a", "#e8a03a",
  ),
  // Rose evening
  love: tone(
    "#b687ae", "#ffd0cf", "#ffc2ae", "#dba9b0", "#2a3520", "#8f9a55",
    "#f27aa5", "#d62a50", "#d982c4",
  ),
  // Cold steel storm
  sigma: tone(
    "#46586a", "#b4c2c8", "#dfe8ea", "#8b9ba3", "#17281f", "#5f7f5a",
    "#dfe5ea", "#a3202c", "#5d7fa6",
  ),
  // Bright midday
  funny: tone(
    "#2f9fdc", "#d5f1ee", "#fff0a0", "#b5d9c4", "#25450f", "#9cc23a",
    "#ffc53a", "#ff7a2f", "#ee6fb4",
  ),
  // Clear turquoise morning
  inspiration: tone(
    "#3aa3ae", "#d6f2e4", "#fff0c4", "#a6d2c6", "#143b2a", "#74b265",
    "#6fc6d8", "#f08a7a", "#5a8fe0",
  ),
  // Crisp blue
  business: tone(
    "#3570b4", "#cddff0", "#f6f2dc", "#a3bbd2", "#16332a", "#6b9a58",
    "#7fb0ec", "#2f62c4", "#4a78d8",
  ),
  // Emerald and gold
  economics: tone(
    "#4f9a86", "#e2ecc4", "#ffe694", "#b0cba0", "#123a1c", "#7cb043",
    "#f2cf4e", "#e0a020", "#5fb890",
  ),
  // Warm harvest
  gratitude: tone(
    "#a99aa8", "#ffdcb8", "#ffcf90", "#dcb898", "#35340f", "#b39a45",
    "#f7ad86", "#cf5a30", "#c77f9a",
  ),
  // Sunny pink and yellow
  happiness: tone(
    "#56b0e4", "#ffeac4", "#ffe384", "#d5d8b0", "#28430f", "#a5bf42",
    "#ff93b4", "#ffb52e", "#c58af0",
  ),
};

export function lerpLab(from: Lab, to: Lab, t: number): Lab {
  return [
    from[0] + (to[0] - from[0]) * t,
    from[1] + (to[1] - from[1]) * t,
    from[2] + (to[2] - from[2]) * t,
  ];
}

export function lerpTone(from: Tone, to: Tone, t: number): Tone {
  return mapTone((key) => lerpLab(from[key], to[key], t));
}

/** The tone for a quote: an even blend of the moods of all its known tags. */
export function toneForTags(tags: string[]): Tone {
  const moods = tags
    .map((tag) => tag.toLowerCase())
    .filter((tag) => Object.hasOwn(TONES, tag))
    .map((tag) => TONES[tag]);

  if (moods.length === 0) return DEFAULT_TONE;

  return moods.reduce((blend, mood, i) => lerpTone(blend, mood, 1 / (i + 1)));
}

/** A CSS accent in the garden's flower colour, legible on light and dark. */
export function moodAccent(tags: string[]): string {
  const [, a, b] = toneForTags(tags).petalB;

  return `oklab(0.64 ${a.toFixed(3)} ${b.toFixed(3)})`;
}

const NIGHT: Partial<Record<ToneKey, [target: Lab, amount: number]>> = {
  skyTop: [hexToLab("#070b1c"), 0.84],
  skyLow: [hexToLab("#1a2440"), 0.74],
  sun: [hexToLab("#b9c8ee"), 0.72],
  haze: [hexToLab("#141d33"), 0.76],
};

/** The same mood after dark: moonlit, but still tinted by the quote. */
export function nightTone(day: Tone): Tone {
  return mapTone((key) => {
    const night = NIGHT[key];

    if (night) return lerpLab(day[key], ...night);

    const [L, a, b] = day[key];

    return [L * 0.6, a * 0.6, b * 0.6 - 0.018];
  });
}

export function easeInOut(t: number) {
  return t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2;
}

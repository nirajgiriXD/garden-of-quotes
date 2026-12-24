import { describe, expect, it } from "vitest";

import {
  easeInOut,
  hexToLab,
  labToLinearRgb,
  moodAccent,
  nightTone,
  toneForTags,
} from "@/lib/garden/moods";

describe("toneForTags", () => {
  it("gives different tags different tones", () => {
    expect(toneForTags(["love"])).not.toEqual(toneForTags(["wisdom"]));
  });

  it("falls back to one default for unknown or missing tags", () => {
    expect(toneForTags(["constructor"])).toEqual(toneForTags([]));
  });

  it("blends every known tag evenly, whatever the order", () => {
    const blend = toneForTags(["love", "wisdom", "funny"]).skyTop[0];
    const parts = ["love", "wisdom", "funny"].map(
      (tag) => toneForTags([tag]).skyTop[0],
    );

    expect(blend).toBeCloseTo(parts.reduce((a, b) => a + b) / 3);
  });
});

describe("moodAccent", () => {
  it("is a CSS colour that follows the tags", () => {
    expect(moodAccent(["love"])).toMatch(/^oklab\(0\.64 -?[\d.]+ -?[\d.]+\)$/);
    expect(moodAccent(["love"])).not.toBe(moodAccent(["business"]));
  });
});

describe("colour helpers", () => {
  it("round-trips white and black", () => {
    labToLinearRgb(hexToLab("#ffffff")).forEach((c) =>
      expect(c).toBeCloseTo(1, 3),
    );
    labToLinearRgb(hexToLab("#000000")).forEach((c) =>
      expect(c).toBeCloseTo(0, 3),
    );
  });

  it("darkens the sky at night", () => {
    const day = toneForTags(["love"]);

    expect(nightTone(day).skyTop[0]).toBeLessThan(day.skyTop[0]);
  });
});

describe("easeInOut", () => {
  it("starts and ends gently", () => {
    expect(easeInOut(0)).toBe(0);
    expect(easeInOut(0.5)).toBeCloseTo(0.5);
    expect(easeInOut(1)).toBe(1);
    expect(easeInOut(0.1)).toBeLessThan(0.05);
    expect(easeInOut(0.9)).toBeGreaterThan(0.95);
  });
});

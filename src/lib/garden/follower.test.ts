import { describe, expect, it } from "vitest";

import { REACTION_DELAY_MS, createFollower } from "@/lib/garden/follower";

const FRAME_MS = 10;

/** Strength at every frame after the pointer appears at time zero. */
function strengths(durationMs: number) {
  const follower = createFollower();
  const seen: number[] = [];

  follower.send({ x: 0.5, y: -0.5, near: 1 }, 0);
  for (let now = 0; now <= durationMs; now += FRAME_MS) {
    follower.step(now, FRAME_MS / 1000);
    seen.push(follower.state.strength);
  }

  return seen;
}

describe("createFollower", () => {
  it("does nothing until the reaction delay has passed", () => {
    expect(Math.max(...strengths(REACTION_DELAY_MS - FRAME_MS))).toBe(0);
  });

  it("starts moving without a jolt", () => {
    const seen = strengths(2000);
    const steps = seen.slice(1).map((value, i) => value - seen[i]);
    const first = steps.find((step) => step > 0) ?? 0;

    expect(first).toBeLessThan(Math.max(...steps) * 0.05);
  });

  it("eases in, eases out and never overshoots", () => {
    const seen = strengths(4000);
    const steps = seen.slice(1).map((value, i) => value - seen[i]);
    const fastest = steps.indexOf(Math.max(...steps));

    expect(fastest * FRAME_MS).toBeGreaterThan(REACTION_DELAY_MS + 100);
    expect(steps.every((step) => step >= 0)).toBe(true);
    expect(seen.at(-1)).toBeCloseTo(1, 2);
    expect(Math.max(...seen)).toBeLessThanOrEqual(1);
  });
});

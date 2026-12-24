/** How long the plants take to notice the pointer. */
export const REACTION_DELAY_MS = 100;
/** Higher settles sooner; 7 eases through a change in under a second. */
const EAGERNESS = 7;
/** Rounds off sudden pointer moves so the lean starts without a jolt. */
const SOFTENING = 14;
const UNNOTICED = 0.02;

type Target = { x: number; y: number; near: number };

/**
 * Trails the pointer late and softly. Each axis is a critically damped spring
 * chasing a softened target, so it leaves gently, arrives gently and never
 * swings past.
 */
export function createFollower() {
  const queue: (Target & { due: number })[] = [];
  const state = { x: 0, y: 0, strength: 0, vx: 0, vy: 0, vStrength: 0 };
  let target: Target = { x: 0, y: 0, near: 0 };
  const soft: Target = { ...target };

  return {
    state,
    send(next: Target, now: number) {
      queue.push({ ...next, due: now + REACTION_DELAY_MS });
    },
    step(now: number, dt: number) {
      while (queue.length > 0 && queue[0].due <= now) {
        target = queue.shift() ?? target;
      }

      // Arrive in place rather than sweeping in from where the pointer left.
      if (state.strength < UNNOTICED) {
        state.x = soft.x = target.x;
        state.y = soft.y = target.y;
        state.vx = 0;
        state.vy = 0;
      }

      const blend = 1 - Math.exp(-SOFTENING * dt);

      soft.x += (target.x - soft.x) * blend;
      soft.y += (target.y - soft.y) * blend;
      soft.near += (target.near - soft.near) * blend;

      const pull = (from: number, to: number, velocity: number) =>
        velocity +
        (EAGERNESS * EAGERNESS * (to - from) - 2 * EAGERNESS * velocity) * dt;

      state.vx = pull(state.x, soft.x, state.vx);
      state.vy = pull(state.y, soft.y, state.vy);
      state.vStrength = pull(state.strength, soft.near, state.vStrength);
      state.x += state.vx * dt;
      state.y += state.vy * dt;
      state.strength += state.vStrength * dt;
    },
  };
}

import { describe, expect, it } from 'vitest';
import { createCapsules, JAR_RADIUS, stepCapsules } from '../lib/capsule-physics';

describe('capsule physics', () => {
  it.each([0, 1, 2, 8, 9, 10, 17, 40, 100, 300])('fits %i entries without clipping or overlaps', count => {
    const balls = createCapsules(count);
    expect(balls).toHaveLength(count);
    expect(new Set(balls.map(ball => ball.colorIndex)).size).toBe(count);
    for (const [index, ball] of balls.entries()) {
      expect(Math.hypot(ball.x, ball.y) + ball.r).toBeLessThanOrEqual(JAR_RADIUS + 1e-6);
      expect(balls.slice(index + 1).some(other => Math.hypot(other.x - ball.x, other.y - ball.y) < ball.r * 2)).toBe(false);
    }
  });

  it.each([60, 120])('rotates around the centre in either direction at %i fps', fps => {
    for (const direction of [-1, 1]) {
      const balls = createCapsules(17);
      let orbit = 0;
      for (let frame = 0; frame < fps; frame++) {
        const previous = balls.map(b => Math.atan2(b.y, b.x));
        stepCapsules(balls, 1 / fps, true, frame / fps, direction);
        balls.forEach((b, index) => {
          const delta = Math.atan2(b.y, b.x) - previous[index]!;
          orbit += Math.atan2(Math.sin(delta), Math.cos(delta)) / balls.length;
        });
      }
      expect(orbit * direction).toBeGreaterThan(4.5);
      expect(balls.every(b => Number.isFinite(b.angle))).toBe(true);
    }
  });

  it.each([30, 60, 120])('keeps every ball in the glass at %i fps', fps => {
    const balls = createCapsules(17);
    const original = [...balls];
    let highest = JAR_RADIUS;
    let extent = 0;
    for (let frame = 0; frame < fps * 4; frame++) {
      stepCapsules(balls, 1 / fps, frame < fps * 2, frame / fps);
      for (const ball of balls) {
        highest = Math.min(highest, ball.y);
        extent = Math.max(extent, Math.hypot(ball.x, ball.y) + ball.r);
      }
    }
    expect(highest).toBeLessThan(-45);
    expect(extent).toBeLessThanOrEqual(JAR_RADIUS + 1e-6);
    expect(balls.every((ball, index) => ball === original[index])).toBe(true);
    expect(balls.every(ball => ball.y > -20)).toBe(true);
  });

  it('only removes the winner from collisions', () => {
    const balls = createCapsules(17);
    const winner = balls[13]!;
    winner.exiting = true;
    const before = { ...winner };
    stepCapsules(balls, 4, true, 1);
    expect(winner).toEqual(before);
    expect(balls.filter(ball => !ball.exiting)).toHaveLength(16);
  });
});

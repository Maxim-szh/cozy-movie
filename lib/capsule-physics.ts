export interface Capsule {
  x: number;
  y: number;
  angle?: number;
  vx: number;
  vy: number;
  r: number;
  colorIndex: number;
  exiting: boolean;
}

export const JAR_RADIUS = 100;

export function createCapsules(count: number): Capsule[] {
  if (!Number.isInteger(count) || count <= 0) return [];
  const radius = Math.min(23, 64 / Math.sqrt(count));
  const spacing = radius * 2.03;
  const limit = JAR_RADIUS - radius;
  const capsules: Capsule[] = [];
  for (let row = 0; capsules.length < count; row++) {
    const height = limit - row * spacing * Math.sqrt(0.75);
    if (height < -limit) throw new RangeError('Capsules do not fit');
    const width = Math.sqrt(Math.max(0, limit * limit - height * height));
    const offset = (row % 2) / 2;
    const capacity = Math.floor(width / spacing - offset) * 2 + 1 + offset * 2;
    const size = Math.min(capacity, count - capsules.length);
    for (let slot = 0; slot < size; slot++) {
      capsules.push({
        x: (slot - Math.floor((size - 1) / 2 + offset) + offset) * spacing,
        y: height,
        angle: Math.sin(capsules.length * 2.4) * 0.65,
        vx: 0,
        vy: 0,
        r: radius,
        colorIndex: capsules.length,
        exiting: false,
      });
    }
  }
  return capsules;
}

function clampToGlass(ball: Capsule) {
  const limit = JAR_RADIUS - ball.r;
  const squared = ball.x ** 2 + ball.y ** 2;
  if (squared <= limit * limit) return;
  const distance = Math.sqrt(squared);
  const normalX = ball.x / distance;
  const normalY = ball.y / distance;
  ball.x = normalX * limit;
  ball.y = normalY * limit;
  const outward = ball.vx * normalX + ball.vy * normalY;
  if (outward > 0) {
    ball.vx -= 1.52 * outward * normalX;
    ball.vy -= 1.52 * outward * normalY;
  }
}

function collide(first: Capsule, second: Capsule) {
  const dx = second.x - first.x;
  const dy = second.y - first.y;
  const diameter = first.r + second.r;
  const squared = dx * dx + dy * dy;
  if (squared >= diameter * diameter) return;
  const distance = Math.sqrt(squared);
  const normalX = distance ? dx / distance : 1;
  const normalY = distance ? dy / distance : 0;
  const shift = (diameter - distance) / 2;
  first.x -= normalX * shift;
  first.y -= normalY * shift;
  second.x += normalX * shift;
  second.y += normalY * shift;
  const approach = (second.vx - first.vx) * normalX + (second.vy - first.vy) * normalY;
  if (approach >= 0) return;
  const impulse = approach * (approach < -30 ? 0.88 : 0.5);
  first.vx += impulse * normalX;
  first.vy += impulse * normalY;
  second.vx -= impulse * normalX;
  second.vy -= impulse * normalY;
}

export function stepCapsules(balls: Capsule[], elapsed: number, shaking: boolean, time: number, swirl = shaking ? 1 : 0) {
  if (!balls.length || elapsed <= 0) return;
  const active = balls.filter(ball => !ball.exiting);
  const duration = Math.min(elapsed, 0.05);
  const steps = Math.ceil(duration * 120);
  const delta = duration / steps;
  const drag = Math.exp(-(shaking ? 1.4 : 2.6) * delta);
  const diameter = balls[0]!.r * 2;
  const rotation = (shaking ? 5.2 : 2.4) * swirl * delta;
  const cos = Math.cos(rotation);
  const sin = Math.sin(rotation);
  for (let step = 0; step < steps; step++) {
    const now = time + step * delta;
    for (const ball of active) {
      const offset = ball.colorIndex * 2.4;
      if (shaking && swirl) {
        const { x, y, vx, vy } = ball;
        ball.x = x * cos - y * sin;
        ball.y = y * cos + x * sin;
        const strength = Math.min(1, Math.abs(swirl));
        const radius = Math.max(1, Math.hypot(x, y));
        const target = 52 + 24 * Math.sin(offset + now * 4);
        const radial = (target - radius) * 28 / radius;
        ball.vx = vx * cos - vy * sin + (x * radial + Math.sin(offset + now * 7) * 410) * delta * strength;
        ball.vy = vx * sin + vy * cos + (y * radial + Math.cos(offset + now * 6) * 410 - 760) * delta * strength;
      } else if (swirl) {
        const {x,y}=ball;
        ball.x=x*cos-y*sin;
        ball.y=x*sin+y*cos;
        const rate = (4.6 + Math.sin(now * 4 + offset) * 0.8) * swirl;
        const blend = 1 - Math.exp(-10 * delta);
        const lift = Math.min(1, Math.abs(swirl));
        ball.vx += (-ball.y * rate - ball.vx + Math.sin(offset + now * 7) * 54 * lift) * blend;
        ball.vy += (ball.x * rate - ball.vy + Math.cos(offset + now * 6) * 60 * lift) * blend - 750 * lift * delta;
      }
      ball.vx *= drag;
      ball.vy = (ball.vy + 760 * delta) * drag;
      ball.angle = (ball.angle ?? 0) + ((ball.vx * 0.44 - ball.vy * 0.12) / ball.r + swirl * (shaking ? 6.8 : 4)) * delta;
      ball.x += ball.vx * delta;
      ball.y += ball.vy * delta;
      clampToGlass(ball);
    }
    for (let pass = 0; pass < 3; pass++) {
      active.sort((left, right) => left.x - right.x);
      for (let index = 0; index < active.length; index++) {
        const first = active[index]!;
        for (let next = index + 1; next < active.length; next++) {
          const second = active[next]!;
          if (second.x - first.x >= diameter) break;
          collide(first, second);
        }
        clampToGlass(first);
      }
    }
  }
}

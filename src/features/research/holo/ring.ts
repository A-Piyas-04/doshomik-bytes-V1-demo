import { slot } from './stage';

/** Drag distance (px) that turns the ring by one field. */
const STEP = 116;
const SPRING_K = 70;
const SPRING_C = 2 * Math.sqrt(SPRING_K) * 0.82;

interface Listeners {
  /** A field passed the front (while dragging or spinning). */
  pass: (index: number) => void;
  /** The ring came to rest with this field in front. */
  settle: (index: number) => void;
}

const wrap = (i: number, n: number) => ((i % n) + n) % n;

/**
 * The hologram ring's motion, outside React: `pos` counts fields (whole numbers put one field in
 * front). While dragging, `pos` follows the finger, smoothed; on release a critically damped spring
 * carries the release speed to a whole field, at most two past where the drag began. The render
 * loop calls `step(dt)` once a frame; gestures call the drag methods; taps call `hit`.
 */
export class RingController {
  private pos: number;
  private vel = 0;
  private target: number;
  private dragging = false;
  private dragFrom: number;
  private settled: number;
  private passing: number;
  private clock = 0;
  private screen: { x: number; y: number }[] = [];
  private listeners: Listeners | null = null;

  constructor(
    private readonly count: number,
    start: number,
  ) {
    this.pos = start;
    this.target = start;
    this.dragFrom = start;
    this.settled = start;
    this.passing = start;
  }

  listen(listeners: Listeners) {
    this.listeners = listeners;
  }

  time() {
    return this.clock;
  }

  frontIndex() {
    return wrap(Math.round(this.target), this.count);
  }

  passingIndex() {
    return this.passing;
  }

  dragStart() {
    this.dragging = true;
    this.dragFrom = this.pos;
    this.vel = 0;
  }

  dragMove(translationX: number) {
    this.target = this.dragFrom - translationX / STEP;
  }

  dragEnd(velocityX: number) {
    const velocity = -velocityX / STEP;
    const from = Math.round(this.dragFrom);
    this.target = Math.min(from + 2, Math.max(from - 2, Math.round(this.pos + velocity * 0.22)));
    this.vel = velocity;
    this.dragging = false;
  }

  dragCancel() {
    if (!this.dragging) return;
    this.dragging = false;
    this.target = Math.round(this.pos);
  }

  /** Turn the shortest way round until field `index` is in front. */
  spinTo(index: number) {
    const base = Math.round(this.target);
    let delta = wrap(index, this.count) - wrap(base, this.count);
    if (delta > this.count / 2) delta -= this.count;
    if (delta < -this.count / 2) delta += this.count;
    this.target = base + delta;
  }

  /** Advance one frame; returns the ring position to draw. */
  step(dt: number) {
    this.clock += dt;
    if (this.dragging) {
      // Follow the finger closely, without the jitter of raw touch samples.
      const next = this.pos + (this.target - this.pos) * Math.min(1, dt * 28);
      this.vel = (next - this.pos) / Math.max(dt, 1e-3);
      this.pos = next;
    } else {
      const acc = (this.target - this.pos) * SPRING_K - this.vel * SPRING_C;
      this.vel += acc * dt;
      this.pos += this.vel * dt;
      if (Math.abs(this.target - this.pos) < 0.0015 && Math.abs(this.vel) < 0.01) {
        this.pos = this.target;
        this.vel = 0;
        const index = wrap(Math.round(this.target), this.count);
        if (index !== this.settled) {
          this.settled = index;
          this.listeners?.settle(index);
        }
      }
    }
    const passing = wrap(Math.round(this.pos), this.count);
    if (passing !== this.passing) {
      this.passing = passing;
      this.listeners?.pass(passing);
    }
    return this.pos;
  }

  setProjected(points: { x: number; y: number }[]) {
    this.screen = points;
  }

  /** The model nearest a tap (stage coordinates), favouring the one in front; null if none is near. */
  hit(x: number, y: number): number | null {
    let best: number | null = null;
    let bestScore = Infinity;
    this.screen.forEach((p, i) => {
      const front = Math.max(0, slot(i, this.pos, this.count).c);
      const d = Math.hypot(p.x - x, p.y - y);
      if (d > 70 + 60 * front) return;
      const score = d - front * 80;
      if (score < bestScore) {
        bestScore = score;
        best = i;
      }
    });
    return best;
  }
}

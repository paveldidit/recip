import { describe, expect, it } from 'vitest';
import { fit, frameAround, resizeFrom } from './crop-frame';

describe('crop frame', () => {
  it('places a 4:3 frame around the tapped point and keeps it inside the image', () => {
    // tall scroll screenshot: 400 x 2700 CSS px
    const r = frameAround(0.5, 0.1, 400, 2700, true);
    expect(r.w).toBeCloseTo(0.8);
    expect((r.w * 400) / (r.h * 2700)).toBeCloseTo(4 / 3);
    expect(r.x).toBeCloseTo(0.1);
    const edge = frameAround(0.95, 0.0, 400, 2700, true);
    expect(edge.x + edge.w).toBeLessThanOrEqual(1);
    expect(edge.y).toBe(0);
  });

  it('places a square frame for profile pictures, narrower on a wide photo', () => {
    const tall = frameAround(0.5, 0.5, 300, 400, true, 1);
    expect(tall.w * 300).toBeCloseTo(tall.h * 400);
    const wide = frameAround(0.5, 0.5, 800, 400, true, 1);
    expect(wide.h).toBeCloseTo(1);
    expect(wide.w * 800).toBeCloseTo(400);
    const r = resizeFrom('se', wide, -0.1, 0, 800, 400, true, 1);
    expect(r.w * 800).toBeCloseTo(r.h * 400);
  });

  it('keeps a moved frame inside the image', () => {
    expect(fit({ x: 0.9, y: -0.2, w: 0.5, h: 0.3 })).toEqual({ x: 0.5, y: 0, w: 0.5, h: 0.3 });
  });

  it('resizes from a corner, free and with fixed ratio', () => {
    const start = { x: 0.2, y: 0.2, w: 0.4, h: 0.2 };
    const free = resizeFrom('se', start, 0.1, 0.05, 400, 800, false);
    expect(free.w).toBeCloseTo(0.5);
    expect(free.h).toBeCloseTo(0.25);
    const fixed = resizeFrom('nw', start, -0.1, 0, 400, 800, true);
    expect(fixed.x + fixed.w).toBeCloseTo(0.6);
    expect((fixed.w * 400) / (fixed.h * 800)).toBeCloseTo(4 / 3);
  });

  it('never shrinks below the minimum size', () => {
    const r = resizeFrom('se', { x: 0.2, y: 0.2, w: 0.4, h: 0.2 }, -1, -1, 400, 800, false);
    expect(r.w * 400).toBeGreaterThanOrEqual(40 - 1e-9);
    expect(r.h * 800).toBeGreaterThanOrEqual(40 - 1e-9);
  });
});

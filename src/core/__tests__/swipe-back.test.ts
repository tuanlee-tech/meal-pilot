import { describe, expect, it } from 'vitest';
import {
  buildSwipeBackConfig,
  computeSwipeBackActiveArea,
  isWithinSwipeBackActiveArea,
} from '../swipe-back';

describe('swipe-back pure helpers', () => {
  describe('computeSwipeBackActiveArea', () => {
    it('computes half of mobile portrait viewport widths', () => {
      expect(computeSwipeBackActiveArea(320)).toBe(160);
      expect(computeSwipeBackActiveArea(375)).toBe(188);
      expect(computeSwipeBackActiveArea(390)).toBe(195);
      expect(computeSwipeBackActiveArea(408)).toBe(204);
      expect(computeSwipeBackActiveArea(430)).toBe(215);
      expect(computeSwipeBackActiveArea(520)).toBe(260);
    });

    it('clamps to minimum active area on very small widths', () => {
      expect(computeSwipeBackActiveArea(40)).toBe(30);
    });

    it('caps active area at maximum on wide viewports', () => {
      expect(computeSwipeBackActiveArea(768)).toBe(320);
      expect(computeSwipeBackActiveArea(844)).toBe(320);
      expect(computeSwipeBackActiveArea(1280)).toBe(320);
    });

    it('falls back to default half-width (195) for invalid inputs', () => {
      expect(computeSwipeBackActiveArea(0)).toBe(195);
      expect(computeSwipeBackActiveArea(-100)).toBe(195);
      expect(computeSwipeBackActiveArea(Number.NaN)).toBe(195);
      expect(computeSwipeBackActiveArea(Number.POSITIVE_INFINITY)).toBe(195);
    });
  });

  describe('buildSwipeBackConfig', () => {
    it('builds Framework7 iosSwipeBack config from viewport width', () => {
      expect(buildSwipeBackConfig(390)).toEqual({
        iosSwipeBack: true,
        iosSwipeBackActiveArea: 195,
        iosSwipeBackThreshold: 12,
      });
    });
  });

  describe('isWithinSwipeBackActiveArea', () => {
    it('returns true when offsetX is within [0, activeAreaPx]', () => {
      expect(isWithinSwipeBackActiveArea(0, 195)).toBe(true);
      expect(isWithinSwipeBackActiveArea(100, 195)).toBe(true);
      expect(isWithinSwipeBackActiveArea(195, 195)).toBe(true);
    });

    it('returns false when offsetX is outside [0, activeAreaPx] or invalid', () => {
      expect(isWithinSwipeBackActiveArea(196, 195)).toBe(false);
      expect(isWithinSwipeBackActiveArea(300, 195)).toBe(false);
      expect(isWithinSwipeBackActiveArea(-1, 195)).toBe(false);
      expect(isWithinSwipeBackActiveArea(Number.NaN, 195)).toBe(false);
    });
  });
});

/// <reference types="jest" />
import {
  calculateCoverCropBounds,
  calculateResizeDimensions,
} from '../src/features/pill_image_search/utils/cameraCropUtils';

describe('cameraCropUtils', () => {
  it('maps a centered portrait guide rect on resizeMode="cover" to exact image pixels', () => {
    const viewfinderSize = { width: 390, height: 710 };
    const cropSide = 390 * 0.5;
    const guideRect = {
      x: (390 - cropSide) / 2,
      y: (710 - cropSide) / 2,
      width: cropSide,
      height: cropSide,
    };

    const bounds = calculateCoverCropBounds(
      { width: 3024, height: 4032 },
      viewfinderSize,
      guideRect,
    );

    expect(bounds.width).toBe(1107);
    expect(bounds.height).toBe(1107);
    expect(bounds.endX - bounds.startX).toBe(bounds.width);
    expect(bounds.endY - bounds.startY).toBe(bounds.height);
    expect(bounds.startX).toBeGreaterThanOrEqual(0);
    expect(bounds.startY).toBeGreaterThanOrEqual(0);
    expect(bounds.endX).toBeLessThanOrEqual(3024);
    expect(bounds.endY).toBeLessThanOrEqual(4032);
    // 중앙 대칭 확인
    expect(Math.abs(bounds.startX + bounds.endX - 3024)).toBeLessThanOrEqual(1);
    expect(Math.abs(bounds.startY + bounds.endY - 4032)).toBeLessThanOrEqual(1);
  });

  it('maps a centered wide/tablet guide rect on resizeMode="cover" (width-constrained)', () => {
    const viewfinderSize = { width: 700, height: 600 };
    const cropSide = 700 * 0.5;
    const guideRect = {
      x: (700 - cropSide) / 2,
      y: (600 - cropSide) / 2,
      width: cropSide,
      height: cropSide,
    };

    const bounds = calculateCoverCropBounds(
      { width: 3024, height: 4032 },
      viewfinderSize,
      guideRect,
    );

    expect(bounds).toEqual({
      startX: 756,
      startY: 1260,
      endX: 2268,
      endY: 2772,
      width: 1512,
      height: 1512,
    });
  });

  it('falls back to centered 50% square when viewfinderSize or guideRect is null', () => {
    expect(
      calculateCoverCropBounds({ width: 3024, height: 4032 }, null, null),
    ).toEqual({
      startX: 756,
      startY: 1260,
      endX: 2268,
      endY: 2772,
      width: 1512,
      height: 1512,
    });
  });

  it('clamps out-of-bounds guideRect safely inside image dimensions', () => {
    const bounds = calculateCoverCropBounds(
      { width: 1000, height: 1000 },
      { width: 400, height: 400 },
      { x: -100, y: 300, width: 600, height: 600 },
    );

    expect(bounds.startX).toBeGreaterThanOrEqual(0);
    expect(bounds.startY).toBeGreaterThanOrEqual(0);
    expect(bounds.endX).toBeLessThanOrEqual(1000);
    expect(bounds.endY).toBeLessThanOrEqual(1000);
    expect(bounds.endX).toBeGreaterThan(bounds.startX);
    expect(bounds.endY).toBeGreaterThan(bounds.startY);
  });

  it('skips upscaling when within max dimensions and resizes proportionally when exceeded', () => {
    expect(calculateResizeDimensions(1107, 1107, 1536, 1536)).toBeNull();
    expect(calculateResizeDimensions(1536, 1536, 1536, 1536)).toBeNull();
    expect(calculateResizeDimensions(2000, 2000, 1536, 1536)).toEqual({
      width: 1536,
      height: 1536,
    });
  });
});

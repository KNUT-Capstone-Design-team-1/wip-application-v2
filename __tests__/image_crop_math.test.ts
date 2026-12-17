/// <reference types="jest" />
import {
  MIN_CROP_PX,
  ONE_FINGER_ZOOM_DOUBLE_DISTANCE,
  RECOMMENDED_CROP_PX,
  calculateCropMetrics,
  calculateOneFingerZoomScale,
  clampPanForAngle,
  computeFreeAngleCropSpec,
  getMinScaleForAngle,
  getProjectedCropPx,
  normalizeSignedAngle,
  resolveCropQualityWarning,
  resolveRotatedPixelCropRect,
} from '../src/features/pill_image_search/utils/imageCropMath';

describe('imageCropMath', () => {
  it('normalizes arbitrary angles to (-180, 180] and avoids negative zero', () => {
    expect(normalizeSignedAngle(0)).toBe(0);
    expect(normalizeSignedAngle(-180)).toBe(180);
    expect(normalizeSignedAngle(180)).toBe(180);
    expect(normalizeSignedAngle(270)).toBe(-90);
    expect(normalizeSignedAngle(390)).toBe(30);
    expect(normalizeSignedAngle(-30)).toBe(-30);
  });

  it('computes minimum cover scale per rotation angle to prevent black corners', () => {
    expect(getMinScaleForAngle(0)).toBeCloseTo(1);
    expect(getMinScaleForAngle(90)).toBeCloseTo(1);
    expect(getMinScaleForAngle(180)).toBeCloseTo(1);
    expect(getMinScaleForAngle(45)).toBeCloseTo(Math.SQRT2);
    expect(getMinScaleForAngle(-45)).toBeCloseTo(Math.SQRT2);
  });

  it('computes dynamic maxScale from MIN_CROP_PX (512) and marks low-resolution images', () => {
    expect(MIN_CROP_PX).toBe(512);
    expect(RECOMMENDED_CROP_PX).toBe(768);

    const highRes = calculateCropMetrics(3024, 4032, 300);
    expect(highRes.minScale).toBe(1);
    expect(highRes.maxScale).toBeCloseTo(3024 / MIN_CROP_PX);
    expect(highRes.isLowResolution).toBe(false);
    expect(highRes.baseRenderedWidth).toBe(300);
    expect(highRes.baseRenderedHeight).toBe(400);

    const lowRes = calculateCropMetrics(400, 400, 300);
    expect(lowRes.minScale).toBe(1);
    expect(lowRes.maxScale).toBe(1);
    expect(lowRes.isLowResolution).toBe(true);
  });

  it('resolves two-tier 768px crop quality warnings for low-res sources and over-zoomed crops', () => {
    expect(getProjectedCropPx(3024, 1)).toBe(3024);
    expect(getProjectedCropPx(3024, 4.5)).toBe(672);

    expect(resolveCropQualityWarning(3024, 1)).toBe('none');
    expect(resolveCropQualityWarning(3024, 3)).toBe('none');
    expect(resolveCropQualityWarning(3024, 4.5)).toBe('over_zoomed');
    expect(resolveCropQualityWarning(640, 1)).toBe('low_source');
    expect(resolveCropQualityWarning(400, 1)).toBe('low_source');
  });

  it('clamps pan offsets within rotated image local bounds', () => {
    // 0도, scale=2, 300x400 base -> maxLx=150, maxLy=250
    expect(clampPanForAngle(500, -500, 300, 400, 300, 2, 0)).toEqual({
      translateX: 150,
      translateY: -250,
    });

    // 90도 회전 시 가로/세로 허용 범위가 스왑됨(maxX=250, maxY=150)
    const rotated = clampPanForAngle(500, 500, 300, 400, 300, 2, 90);
    expect(rotated.translateX).toBeCloseTo(250);
    expect(rotated.translateY).toBeCloseTo(150);

    // 45도 최소 배율(sqrt(2))에서는 정사각형(300x300) 기준 팬 여유가 0
    const angledTight = clampPanForAngle(
      100,
      100,
      300,
      300,
      300,
      Math.SQRT2,
      45,
    );
    expect(angledTight.translateX).toBeCloseTo(0);
    expect(angledTight.translateY).toBeCloseTo(0);
  });

  it('maps free-angle transforms to exact pixel crop rects', () => {
    const metrics = calculateCropMetrics(3024, 4032, 300);

    const centeredSpec = computeFreeAngleCropSpec(metrics, 300, {
      scale: 1,
      translateX: 0,
      translateY: 0,
      rotationDeg: 0,
    });
    expect(
      resolveRotatedPixelCropRect(3024, 4032, 3024, 4032, centeredSpec),
    ).toEqual({
      originX: 0,
      originY: 504,
      width: 3024,
      height: 3024,
    });

    // 90도 회전 + 2배 확대
    const rotatedZoomSpec = computeFreeAngleCropSpec(metrics, 300, {
      scale: 2,
      translateX: 0,
      translateY: 0,
      rotationDeg: 90,
    });
    expect(
      resolveRotatedPixelCropRect(3024, 4032, 4032, 3024, rotatedZoomSpec),
    ).toEqual({
      originX: 1260,
      originY: 756,
      width: 1512,
      height: 1512,
    });

    // 45도 자유 각도 회전 시 scale < sqrt(2) 입력도 sqrt(2)로 자동 보정됨
    const free45Spec = computeFreeAngleCropSpec(metrics, 300, {
      scale: 1,
      translateX: 0,
      translateY: 0,
      rotationDeg: 45,
    });
    const rect45 = resolveRotatedPixelCropRect(
      3024,
      4032,
      4989,
      4989,
      free45Spec,
    );
    expect(rect45.width).toBe(Math.round(3024 / Math.SQRT2));
    expect(rect45.height).toBe(rect45.width);
  });

  it('calculates one-finger zoom scale smoothly and clamps to rubber-band bounds', () => {
    expect(
      calculateOneFingerZoomScale(1, ONE_FINGER_ZOOM_DOUBLE_DISTANCE, 1, 5),
    ).toBeCloseTo(2);
    expect(
      calculateOneFingerZoomScale(2, -ONE_FINGER_ZOOM_DOUBLE_DISTANCE, 1, 5),
    ).toBeCloseTo(1);
    expect(calculateOneFingerZoomScale(1, -1000, 1, 5)).toBeCloseTo(0.88);
    expect(calculateOneFingerZoomScale(4, 1000, 1, 5)).toBeCloseTo(5 * 1.15);
  });
});

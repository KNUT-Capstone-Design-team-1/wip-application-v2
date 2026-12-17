/// <reference types="jest" />
import {
  calculateCoverCropBounds,
  calculateOpticalGuideRatio,
  calculateResizeDimensions,
  normalizePhotoSizeForViewfinder,
  resolveCameraQualityWarning,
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

  it('compensates guide ratio for resizeMode="cover" aspect crop and clamps to [0.5, 0.7]', () => {
    const portraitViewfinder = { width: 390, height: 700 };

    expect(
      normalizePhotoSizeForViewfinder(
        { width: 4032, height: 3024 },
        portraitViewfinder,
      ),
    ).toEqual({ width: 3024, height: 4032 });

    // 12MP(4032x3024): 50%에서도 약 1123px >= 768px 이므로 기본 0.5 유지
    expect(
      calculateOpticalGuideRatio(
        { width: 4032, height: 3024 },
        portraitViewfinder,
      ),
    ).toBe(0.5);

    // 2560x1920: 단순 50%면 cover 크롭 시 약 713px < 768px -> 비율을 ~0.54로 자동 확장
    const ratio2560 = calculateOpticalGuideRatio(
      { width: 2560, height: 1920 },
      portraitViewfinder,
    );
    expect(ratio2560).toBeGreaterThan(0.5);
    expect(ratio2560).toBeLessThan(0.7);

    // 2560x1920 + 393x700(Pixel 7/iPhone 15 폭): 정수 반올림(53%) 시 762px 오탐이 생기던 경계 케이스도 정확 비율로 >= 768px 확보
    const narrowPortraitViewfinder = { width: 393, height: 700 };
    const ratio2560Narrow = calculateOpticalGuideRatio(
      { width: 2560, height: 1920 },
      narrowPortraitViewfinder,
    );
    const cropSideNarrow = narrowPortraitViewfinder.width * ratio2560Narrow;
    const narrowBounds = calculateCoverCropBounds(
      normalizePhotoSizeForViewfinder(
        { width: 2560, height: 1920 },
        narrowPortraitViewfinder,
      ),
      narrowPortraitViewfinder,
      {
        x: (narrowPortraitViewfinder.width - cropSideNarrow) / 2,
        y: (narrowPortraitViewfinder.height - cropSideNarrow) / 2,
        width: cropSideNarrow,
        height: cropSideNarrow,
      },
    );
    expect(
      Math.min(narrowBounds.width, narrowBounds.height),
    ).toBeGreaterThanOrEqual(768);
    expect(
      resolveCameraQualityWarning(
        Math.min(narrowBounds.width, narrowBounds.height),
        1,
      ),
    ).toBe('none');

    // 1920x1080: 768px 확보에 71.8% 필요 -> 최대 상한 0.7로 클램핑
    expect(
      calculateOpticalGuideRatio(
        { width: 1920, height: 1080 },
        portraitViewfinder,
      ),
    ).toBe(0.7);
  });

  it('resolves camera quality warnings for low cropped resolution and high digital zoom', () => {
    expect(resolveCameraQualityWarning(1107, 1)).toBe('none');
    expect(resolveCameraQualityWarning(1107, 2)).toBe('none');
    expect(resolveCameraQualityWarning(1107, 3)).toBe('high_zoom');
    expect(resolveCameraQualityWarning(740, 1)).toBe('low_resolution');
    expect(resolveCameraQualityWarning(740, 4)).toBe('low_resolution');
  });
});

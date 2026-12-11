import {
  clampCameraZoom,
  getSupportedZoomPresets,
} from '../src/features/pill_image_search/utils/cameraZoomUtils';

describe('cameraZoomUtils', () => {
  it('clamps zoom within device minZoom and practical 5x cap', () => {
    expect(clampCameraZoom(0.2, 1, 10)).toBe(1);
    expect(clampCameraZoom(8, 1, 10)).toBe(5);
    expect(clampCameraZoom(4, 1, 3)).toBe(3);
    expect(clampCameraZoom(2.4, 1, 10)).toBe(2.4);
  });

  it('handles minZoom > maxZoom safely without throwing NaN', () => {
    expect(clampCameraZoom(2, 1, 0.5)).toBe(1);
  });

  it('filters zoom presets [1, 2, 3] based on device minZoom/maxZoom', () => {
    expect(getSupportedZoomPresets(1, 1.5)).toEqual([1]);
    expect(getSupportedZoomPresets(1, 2.5)).toEqual([1, 2]);
    expect(getSupportedZoomPresets(0.5, 10)).toEqual([1, 2, 3]);
  });
});

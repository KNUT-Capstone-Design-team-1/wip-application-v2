/// <reference types="jest" />
import {
  clampCameraZoom,
  easeOutCubic,
  getSupportedZoomPresets,
  isRecoverableCameraError,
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

  it('computes easeOutCubic with [0, 1] clamping', () => {
    expect(easeOutCubic(-0.5)).toBe(0);
    expect(easeOutCubic(0)).toBe(0);
    expect(easeOutCubic(0.5)).toBeCloseTo(0.875);
    expect(easeOutCubic(0.5)).toBeGreaterThan(0.5);
    expect(easeOutCubic(1)).toBe(1);
    expect(easeOutCubic(2)).toBe(1);
  });

  it('identifies recoverable transient camera errors vs fatal errors', () => {
    expect(
      isRecoverableCameraError(
        new Error(
          'androidx.camera.core.CameraControl$OperationCanceledException: Camera is not active.',
        ),
      ),
    ).toBe(true);
    expect(
      isRecoverableCameraError(new Error('The Zoom animation was canceled!')),
    ).toBe(true);
    expect(
      isRecoverableCameraError(new Error('Camera device disconnected')),
    ).toBe(false);
    expect(
      isRecoverableCameraError(new Error('Permission denied for camera')),
    ).toBe(false);
  });
});

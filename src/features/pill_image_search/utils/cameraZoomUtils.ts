const DEFAULT_PRACTICAL_ZOOM_CAP = 5;
const DEFAULT_ZOOM_PRESETS = [1, 2, 3];

/**
 * 기기 최소/최대 줌 범위와 알약 촬영 실용 상한(기본 5x) 내에서 배율을 클램핑합니다.
 */
export const clampCameraZoom = (
  zoom: number,
  minZoom: number,
  maxZoom: number,
  practicalCap: number = DEFAULT_PRACTICAL_ZOOM_CAP,
): number => {
  const effectiveMax = Math.max(minZoom, Math.min(maxZoom, practicalCap));
  return Math.min(effectiveMax, Math.max(minZoom, zoom));
};

/**
 * 기기가 실제로 지원하는 배율 프리셋만 필터링합니다.
 */
export const getSupportedZoomPresets = (
  minZoom: number,
  maxZoom: number,
  presets: number[] = DEFAULT_ZOOM_PRESETS,
): number[] => {
  return presets.filter((preset) => preset >= minZoom && preset <= maxZoom);
};

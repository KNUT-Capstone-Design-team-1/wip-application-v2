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

/**
 * 0..1 진행률에 대한 Ease-Out Cubic 보간 값을 반환합니다.
 */
export const easeOutCubic = (t: number): number => {
  const clamped = Math.min(1, Math.max(0, t));
  return 1 - (1 - clamped) ** 3;
};

const RECOVERABLE_CAMERA_ERROR_PATTERNS = [
  'operationcanceledexception',
  'camera is not active',
  'the zoom animation was canceled',
] as const;

/**
 * 세션 전환·제어 취소 등 복구 가능한 일시적 카메라 에러인지 판별합니다.
 */
export const isRecoverableCameraError = (error: unknown): boolean => {
  const rawText =
    error instanceof Error
      ? `${error.message} ${error.stack ?? ''}`
      : String(error ?? '');
  const normalized = rawText.toLowerCase();
  return RECOVERABLE_CAMERA_ERROR_PATTERNS.some((pattern) =>
    normalized.includes(pattern),
  );
};

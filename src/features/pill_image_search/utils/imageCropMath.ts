export const MIN_CROP_PX = 512;
export const RECOMMENDED_CROP_PX = 768;
export const CROP_JPEG_COMPRESS = 0.9;
export const ONE_FINGER_ZOOM_DOUBLE_DISTANCE = 150;

export type CropQualityWarning = 'none' | 'low_source' | 'over_zoomed';

export interface CropTransform {
  scale: number;
  translateX: number;
  translateY: number;
  rotationDeg: number;
}

export interface CropMetrics {
  imgWidth: number;
  imgHeight: number;
  imgMinSide: number;
  baseScale: number;
  baseRenderedWidth: number;
  baseRenderedHeight: number;
  minScale: number;
  maxScale: number;
  isLowResolution: boolean;
}

export interface FreeAngleCropSpec {
  rotationDeg: number;
  centerOffsetXRatio: number;
  centerOffsetYRatio: number;
  cropSideRatio: number;
}

export interface PixelCropRect {
  originX: number;
  originY: number;
  width: number;
  height: number;
}

/**
 * 임의 각도를 (-180, 180] 범위의 정규화된 각도로 변환합니다.
 */
export const normalizeSignedAngle = (deg: number): number => {
  'worklet';
  const wrapped = (((deg % 360) + 540) % 360) - 180;
  if (wrapped === -180) return 180;
  return wrapped === 0 ? 0 : wrapped;
};

/**
 * 회전 각도에서 정사각형 크롭 창에 검은 모서리 여백이 생기지 않기 위한 최소 확대 배율(|cos θ| + |sin θ|)을 반환합니다.
 */
export const getMinScaleForAngle = (rotationDeg: number): number => {
  'worklet';
  const rad = (rotationDeg * Math.PI) / 180;
  return Math.abs(Math.cos(rad)) + Math.abs(Math.sin(rad));
};

/**
 * 현재 회전 각도와 확대 배율에서 이미지 바깥 검은 여백이 생기지 않도록 화면 팬 좌표를 클램핑합니다.
 * 화면 팬 (tx, ty)를 이미지 로컬 축으로 역회전해 허용 경계를 검사한 뒤 다시 화면 좌표로 복원합니다.
 */
export const clampPanForAngle = (
  tx: number,
  ty: number,
  baseRenderedWidth: number,
  baseRenderedHeight: number,
  cropSize: number,
  scale: number,
  rotationDeg: number,
): { translateX: number; translateY: number } => {
  'worklet';
  const rad = (rotationDeg * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);
  const k = Math.abs(cos) + Math.abs(sin);

  const safeScale = Math.max(k, scale);
  const lx = tx * cos + ty * sin;
  const ly = -tx * sin + ty * cos;

  const maxLx = Math.max(0, (baseRenderedWidth * safeScale - cropSize * k) / 2);
  const maxLy = Math.max(
    0,
    (baseRenderedHeight * safeScale - cropSize * k) / 2,
  );

  const clampedLx = Math.max(-maxLx, Math.min(maxLx, lx));
  const clampedLy = Math.max(-maxLy, Math.min(maxLy, ly));

  const outX = clampedLx * cos - clampedLy * sin;
  const outY = clampedLx * sin + clampedLy * cos;

  return {
    translateX: outX === 0 ? 0 : outX,
    translateY: outY === 0 ? 0 : outY,
  };
};

/**
 * 더블탭 후 드래그(One-Finger Zoom) 시 세로 이동량(translationY)을 확대/축소 배율로 변환합니다.
 * 아래(+Y)로 드래그하면 확대, 위(-Y)로 드래그하면 축소되며 드래그 중 가벼운 러버밴드 범위를 허용합니다.
 */
export const calculateOneFingerZoomScale = (
  startScale: number,
  translationY: number,
  minScale: number,
  maxScale: number,
): number => {
  'worklet';
  const rawScale =
    startScale * Math.pow(2, translationY / ONE_FINGER_ZOOM_DOUBLE_DISTANCE);
  const lowerBound = Math.min(minScale, 0.88);
  const upperBound = Math.max(minScale, maxScale) * 1.15;
  return Math.min(upperBound, Math.max(lowerBound, rawScale));
};

/**
 * UI 스레드 제스처 워크릿에서 안전하게 현재 타임스탬프(ms)를 조회합니다.
 */
export const getGestureTimestampMs = (): number => {
  'worklet';
  return Date.now();
};

/**
 * 원본 이미지 크기와 크롭 프레임 크기에 따른 기본 cover 배율과 동적 최소/최대 줌 배율을 계산합니다.
 * 최소 크롭 해상도(MIN_CROP_PX = 512)를 보장하기 위해 maxScale을 동적으로 제한합니다.
 */
export const calculateCropMetrics = (
  imageWidth: number,
  imageHeight: number,
  cropSize: number,
): CropMetrics => {
  const safeCropSize = Math.max(1, cropSize);
  const imgWidth = Math.max(1, Math.round(imageWidth));
  const imgHeight = Math.max(1, Math.round(imageHeight));
  const imgMinSide = Math.max(1, Math.min(imgWidth, imgHeight));

  const baseScale = Math.max(safeCropSize / imgWidth, safeCropSize / imgHeight);
  const baseRenderedWidth = imgWidth * baseScale;
  const baseRenderedHeight = imgHeight * baseScale;
  const minScale = 1;
  const maxScale = Math.max(1, imgMinSide / MIN_CROP_PX);
  const isLowResolution = imgMinSide < MIN_CROP_PX;

  return {
    imgWidth,
    imgHeight,
    imgMinSide,
    baseScale,
    baseRenderedWidth,
    baseRenderedHeight,
    minScale,
    maxScale,
    isLowResolution,
  };
};

/**
 * 현재 확대 배율에서 크롭될 정사각형 한 변의 예상 픽셀 크기를 계산합니다.
 */
export const getProjectedCropPx = (
  imgMinSide: number,
  scale: number,
): number => {
  'worklet';
  return Math.max(1, Math.round(imgMinSide / Math.max(1, scale)));
};

/**
 * 원본 해상도와 현재 확대 배율을 기준으로 권장 최소 해상도(768px) 미만 경고 유형을 판정합니다.
 */
export const resolveCropQualityWarning = (
  imgMinSide: number,
  scale: number,
): CropQualityWarning => {
  if (imgMinSide < RECOMMENDED_CROP_PX) {
    return 'low_source';
  }
  if (getProjectedCropPx(imgMinSide, scale) < RECOMMENDED_CROP_PX) {
    return 'over_zoomed';
  }
  return 'none';
};

/**
 * 자유 각도 회전 + 확대 + 팬 상태를 해상도 무관 정규화 크롭 명세(FreeAngleCropSpec)로 변환합니다.
 */
export const computeFreeAngleCropSpec = (
  metrics: CropMetrics,
  cropSize: number,
  transform: CropTransform,
): FreeAngleCropSpec => {
  const safeCropSize = Math.max(1, cropSize);
  const deg = normalizeSignedAngle(transform.rotationDeg);
  const minScale = getMinScaleForAngle(deg);
  const effMaxScale = Math.max(minScale, metrics.maxScale);
  const clampedScale = Math.min(
    effMaxScale,
    Math.max(minScale, transform.scale),
  );
  const pan = clampPanForAngle(
    transform.translateX,
    transform.translateY,
    metrics.baseRenderedWidth,
    metrics.baseRenderedHeight,
    safeCropSize,
    clampedScale,
    deg,
  );

  const totalScale = metrics.baseScale * clampedScale;
  const denom = totalScale * metrics.imgMinSide;
  const centerOffsetXRatio = -pan.translateX / denom;
  const centerOffsetYRatio = -pan.translateY / denom;

  return {
    rotationDeg: deg,
    centerOffsetXRatio: centerOffsetXRatio === 0 ? 0 : centerOffsetXRatio,
    centerOffsetYRatio: centerOffsetYRatio === 0 ? 0 : centerOffsetYRatio,
    cropSideRatio: safeCropSize / denom,
  };
};

/**
 * 회전 적용 후 실제 네이티브 이미지 바운딩 박스를 기준으로 1:1 정수 픽셀 크롭 영역을 산출합니다.
 */
export const resolveRotatedPixelCropRect = (
  origWidth: number,
  origHeight: number,
  rotatedWidth: number,
  rotatedHeight: number,
  spec: FreeAngleCropSpec,
): PixelCropRect => {
  const origMinSide = Math.max(1, Math.min(origWidth, origHeight));
  const rotW = Math.max(1, Math.round(rotatedWidth));
  const rotH = Math.max(1, Math.round(rotatedHeight));
  const side = Math.max(
    1,
    Math.min(rotW, rotH, Math.round(spec.cropSideRatio * origMinSide)),
  );
  const centerX = rotW / 2 + spec.centerOffsetXRatio * origMinSide;
  const centerY = rotH / 2 + spec.centerOffsetYRatio * origMinSide;

  const originX = Math.max(
    0,
    Math.min(rotW - side, Math.round(centerX - side / 2)),
  );
  const originY = Math.max(
    0,
    Math.min(rotH - side, Math.round(centerY - side / 2)),
  );

  return {
    originX,
    originY,
    width: side,
    height: side,
  };
};

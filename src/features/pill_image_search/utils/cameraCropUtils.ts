export interface Size2D {
  width: number;
  height: number;
}

export interface Rect2D {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface CropBounds {
  startX: number;
  startY: number;
  endX: number;
  endY: number;
  width: number;
  height: number;
}

/**
 * resizeMode="cover" 뷰파인더 위 가이드라인 사각형을 실제 촬영 이미지 픽셀 좌표로 역산합니다.
 * 뷰파인더 레이아웃 측정 전이거나 유효하지 않은 크기인 경우 중앙 50% 정사각형으로 폴백합니다.
 */
export const calculateCoverCropBounds = (
  imageSize: Size2D,
  viewfinderSize: Size2D | null,
  guideRect: Rect2D | null,
): CropBounds => {
  const imgW = Math.max(1, Math.floor(imageSize.width));
  const imgH = Math.max(1, Math.floor(imageSize.height));

  if (
    !viewfinderSize ||
    !guideRect ||
    viewfinderSize.width <= 0 ||
    viewfinderSize.height <= 0 ||
    guideRect.width <= 0 ||
    guideRect.height <= 0
  ) {
    const side = Math.max(1, Math.round(Math.min(imgW, imgH) / 2));
    const startX = Math.max(0, Math.round((imgW - side) / 2));
    const startY = Math.max(0, Math.round((imgH - side) / 2));
    return {
      startX,
      startY,
      endX: startX + side,
      endY: startY + side,
      width: side,
      height: side,
    };
  }

  const scale = Math.max(
    viewfinderSize.width / imgW,
    viewfinderSize.height / imgH,
  );
  const offsetX = (imgW * scale - viewfinderSize.width) / 2;
  const offsetY = (imgH * scale - viewfinderSize.height) / 2;

  const rawStartX = (guideRect.x + offsetX) / scale;
  const rawStartY = (guideRect.y + offsetY) / scale;

  const targetW = Math.max(
    1,
    Math.min(imgW, Math.round(guideRect.width / scale)),
  );
  const targetH = Math.max(
    1,
    Math.min(imgH, Math.round(guideRect.height / scale)),
  );

  const startX = Math.max(0, Math.min(imgW - targetW, Math.round(rawStartX)));
  const startY = Math.max(0, Math.min(imgH - targetH, Math.round(rawStartY)));

  return {
    startX,
    startY,
    endX: startX + targetW,
    endY: startY + targetH,
    width: targetW,
    height: targetH,
  };
};

/**
 * 크롭 결과가 최대 허용 크기를 초과할 때만 비율을 유지하여 리사이즈 목표 크기를 반환합니다.
 * 업스케일링이 필요한 크기 이하이면 null을 반환합니다.
 */
export const calculateResizeDimensions = (
  cropWidth: number,
  cropHeight: number,
  maxWidth: number,
  maxHeight: number,
): Size2D | null => {
  if (cropWidth <= maxWidth && cropHeight <= maxHeight) {
    return null;
  }

  const ratio = Math.min(maxWidth / cropWidth, maxHeight / cropHeight);
  return {
    width: Math.max(1, Math.round(cropWidth * ratio)),
    height: Math.max(1, Math.round(cropHeight * ratio)),
  };
};

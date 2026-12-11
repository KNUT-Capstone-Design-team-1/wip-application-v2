import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import { targetImageSize } from '@constants/size';
import { calculateResizeDimensions } from './cameraCropUtils';
import {
  CROP_JPEG_COMPRESS,
  resolveRotatedPixelCropRect,
  type FreeAngleCropSpec,
} from './imageCropMath';

interface CropAndNormalizeParams {
  uri: string;
  cropSpec: FreeAngleCropSpec;
}

/**
 * expo-image-manipulator를 통해 EXIF 회전이 정규화된 이미지 원본 가로·세로 크기를 조회합니다.
 */
export const getNormalizedImageDimensions = async (
  uri: string,
): Promise<{ width: number; height: number }> => {
  const context = ImageManipulator.manipulate(uri);
  let rendered: Awaited<ReturnType<typeof context.renderAsync>> | undefined;
  try {
    rendered = await context.renderAsync();
    return {
      width: rendered.width,
      height: rendered.height,
    };
  } finally {
    rendered?.release?.();
    context.release?.();
  }
};

/**
 * 선택 이미지를 자유 각도 회전(필요 시) → 실제 회전 바운딩 박스 기준 1:1 크롭 → 최대 1536×1536 리사이즈 → JPEG(0.9) 저장합니다.
 */
export const cropAndNormalizeImage = async ({
  uri,
  cropSpec,
}: CropAndNormalizeParams): Promise<string> => {
  const rawAngle = ((cropSpec.rotationDeg % 360) + 360) % 360;
  const needsRotation = rawAngle >= 0.05 && rawAngle <= 359.95;

  const origCtx = ImageManipulator.manipulate(uri);
  let origRef: Awaited<ReturnType<typeof origCtx.renderAsync>> | undefined;
  let rotCtx: ReturnType<typeof ImageManipulator.manipulate> | undefined;
  let rotRef: Awaited<ReturnType<typeof origCtx.renderAsync>> | undefined;
  let cropCtx: ReturnType<typeof ImageManipulator.manipulate> | undefined;
  let finalRef: Awaited<ReturnType<typeof origCtx.renderAsync>> | undefined;

  try {
    origRef = await origCtx.renderAsync();
    const origW = origRef.width;
    const origH = origRef.height;

    let sourceRef = origRef;
    let rotW = origW;
    let rotH = origH;

    if (needsRotation) {
      rotCtx = ImageManipulator.manipulate(origRef);
      rotCtx.rotate(rawAngle);
      rotRef = await rotCtx.renderAsync();
      sourceRef = rotRef;
      rotW = rotRef.width;
      rotH = rotRef.height;
    }

    const pixelCrop = resolveRotatedPixelCropRect(
      origW,
      origH,
      rotW,
      rotH,
      cropSpec,
    );

    cropCtx = ImageManipulator.manipulate(sourceRef);
    cropCtx.crop(pixelCrop);

    const resizeTarget = calculateResizeDimensions(
      pixelCrop.width,
      pixelCrop.height,
      targetImageSize.width,
      targetImageSize.height,
    );
    if (resizeTarget) {
      cropCtx.resize({
        width: resizeTarget.width,
        height: resizeTarget.height,
      });
    }

    finalRef = await cropCtx.renderAsync();
    const saved = await finalRef.saveAsync({
      format: SaveFormat.JPEG,
      compress: CROP_JPEG_COMPRESS,
    });
    return saved.uri;
  } finally {
    finalRef?.release?.();
    cropCtx?.release?.();
    if (rotRef && rotRef !== origRef) {
      rotRef.release?.();
    }
    rotCtx?.release?.();
    origRef?.release?.();
    origCtx.release?.();
  }
};

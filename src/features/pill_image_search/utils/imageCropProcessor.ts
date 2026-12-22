import {
  ImageManipulator,
  SaveFormat,
  type ImageLoadOptions,
} from 'expo-image-manipulator';
import { targetImageSize } from '@constants/size';
import { calculateResizeDimensions } from './cameraCropUtils';
import {
  CROP_JPEG_COMPRESS,
  resolveRotatedPixelCropRect,
  type FreeAngleCropSpec,
} from './imageCropMath';

const PRE_DECODE_PIXEL_THRESHOLD = 16_000_000;

type ManipulatorContext = ReturnType<typeof ImageManipulator.manipulate>;
type RenderedImageRef = Awaited<ReturnType<ManipulatorContext['renderAsync']>>;

interface CropAndNormalizeParams {
  uri: string;
  cropSpec: FreeAngleCropSpec;
  sourceSize?: { width: number; height: number };
}

/**
 * 16MP를 초과하는 초고해상도 원본을 회전할 때 크롭 목표 해상도(1536px)를 해치지 않는 범위에서
 * 디코딩 단계 사전 다운샘플링 크기를 계산합니다.
 */
const resolvePreDecodeTarget = (
  origW: number,
  origH: number,
  cropSpec: FreeAngleCropSpec,
): {
  loadOptions?: ImageLoadOptions;
  effectiveW: number;
  effectiveH: number;
} => {
  if (origW * origH <= PRE_DECODE_PIXEL_THRESHOLD) {
    return { effectiveW: origW, effectiveH: origH };
  }

  const origMinSide = Math.max(1, Math.min(origW, origH));
  const projectedCropSide = cropSpec.cropSideRatio * origMinSide;
  const maxTargetSide = Math.max(targetImageSize.width, targetImageSize.height);

  if (projectedCropSide <= maxTargetSide) {
    return { effectiveW: origW, effectiveH: origH };
  }

  const scale = maxTargetSide / projectedCropSide;
  const effectiveW = Math.max(1, Math.round(origW * scale));
  const effectiveH = Math.max(1, Math.round(origH * scale));
  return {
    loadOptions: { maxWidth: effectiveW, maxHeight: effectiveH },
    effectiveW,
    effectiveH,
  };
};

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
 * sourceSize가 주어지면 불필요한 원본 조회 renderAsync(1회차)를 생략해 비회전 1패스 / 회전 2패스로 단축합니다.
 */
export const cropAndNormalizeImage = async ({
  uri,
  cropSpec,
  sourceSize,
}: CropAndNormalizeParams): Promise<string> => {
  const rawAngle = ((cropSpec.rotationDeg % 360) + 360) % 360;
  const needsRotation = rawAngle >= 0.05 && rawAngle <= 359.95;

  let origCtx: ManipulatorContext | undefined;
  let origRef: RenderedImageRef | undefined;
  let rotCtx: ManipulatorContext | undefined;
  let rotRef: RenderedImageRef | undefined;
  let cropCtx: ManipulatorContext | undefined;
  let finalRef: RenderedImageRef | undefined;

  try {
    const hasKnownSourceSize =
      sourceSize != null && sourceSize.width > 0 && sourceSize.height > 0;

    // 비회전 + 원본 크기를 이미 아는 경우: 디코딩 → 크롭 → 리사이즈를 단일 패스(1회 renderAsync)로 통합
    if (!needsRotation && hasKnownSourceSize) {
      const pixelCrop = resolveRotatedPixelCropRect(
        sourceSize.width,
        sourceSize.height,
        sourceSize.width,
        sourceSize.height,
        cropSpec,
      );

      cropCtx = ImageManipulator.manipulate(uri);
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
    }

    let origW: number;
    let origH: number;
    let rotW: number;
    let rotH: number;
    let sourceForCrop: NonNullable<typeof origRef>;

    if (needsRotation && hasKnownSourceSize) {
      // 원본 크기를 알면 1회차 origCtx.renderAsync를 생략하고, >16MP 초고해상도는 회전 전 사전 다운샘플링 적용
      const preDecode = resolvePreDecodeTarget(
        sourceSize.width,
        sourceSize.height,
        cropSpec,
      );
      origW = preDecode.effectiveW;
      origH = preDecode.effectiveH;

      rotCtx = preDecode.loadOptions
        ? ImageManipulator.manipulate(uri, preDecode.loadOptions)
        : ImageManipulator.manipulate(uri);
      rotCtx.rotate(rawAngle);
      rotRef = await rotCtx.renderAsync();
      sourceForCrop = rotRef;
      rotW = rotRef.width;
      rotH = rotRef.height;
    } else {
      origCtx = ImageManipulator.manipulate(uri);
      origRef = await origCtx.renderAsync();
      origW = origRef.width;
      origH = origRef.height;
      sourceForCrop = origRef;
      rotW = origW;
      rotH = origH;

      if (needsRotation) {
        rotCtx = ImageManipulator.manipulate(origRef);
        rotCtx.rotate(rawAngle);
        rotRef = await rotCtx.renderAsync();
        sourceForCrop = rotRef;
        rotW = rotRef.width;
        rotH = rotRef.height;
      }
    }

    const pixelCrop = resolveRotatedPixelCropRect(
      origW,
      origH,
      rotW,
      rotH,
      cropSpec,
    );

    cropCtx = ImageManipulator.manipulate(sourceForCrop);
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
    origCtx?.release?.();
  }
};

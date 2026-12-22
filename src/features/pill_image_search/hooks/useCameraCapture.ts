import logger from '@utils/logger';
import { useState, useCallback } from 'react';
import { Platform } from 'react-native';
import { CameraPhotoOutput, Photo } from 'react-native-vision-camera';
import { targetImageSize } from '@constants/size';
import { useToast } from '@hooks/use_toast';
import { Image } from 'react-native-nitro-image';
import {
  calculateCoverCropBounds,
  calculateResizeDimensions,
  type Rect2D,
  type Size2D,
} from '../utils/cameraCropUtils';

const CAPTURE_JPEG_QUALITY = 90;

// 카메라 촬영 동작에 필요한 콜백 속성 정의
interface UseCameraCaptureProps {
  photoOutput: CameraPhotoOutput;
  viewfinderSize: Size2D | null;
  guideRect: Rect2D | null;
  onCapture: (imageUri: string) => void; // 촬영 성공 시 이미지 URI를 전달받는 콜백
  onComplete?: () => void; // 촬영 후가공(Crop/Resize) 프로세스 완료 시 호출되는 콜백
}

// 카메라 렌더링, 사진 촬영 및 가이드라인 1:1 정합 Crop/Resize 로직을 관리하는 커스텀 Hook
export const useCameraCapture = ({
  photoOutput,
  viewfinderSize,
  guideRect,
  onCapture,
  onComplete,
}: UseCameraCaptureProps) => {
  const [isProcessing, setIsProcessing] = useState(false);

  const { showToast } = useToast();

  // 실제 디바이스 카메라 사진 촬영 및 가이드라인 정합 최적화(방향 정규화, 자르기, 크기 조정) 진행
  const capturePhoto = useCallback(async () => {
    if (!photoOutput || isProcessing) return;

    let photo: Photo | undefined,
      rawImg: Image | undefined,
      normalizedImg: Image | undefined,
      cropped: Image | undefined,
      resized: Image | undefined;
    try {
      setIsProcessing(true);
      photo = await photoOutput.capturePhoto({}, {});
      rawImg = await photo.toImageAsync();

      // iOS Nitro Image의 cropAsync는 UIImage.imageOrientation을 반영하지 않고 원본 cgImage를 자르므로 먼저 픽셀 방향을 정규화
      normalizedImg =
        Platform.OS === 'ios' ? await rawImg.rotateAsync(0, false) : rawImg;

      const cropBounds = calculateCoverCropBounds(
        { width: normalizedImg.width, height: normalizedImg.height },
        viewfinderSize,
        guideRect,
      );

      cropped = await normalizedImg.cropAsync(
        cropBounds.startX,
        cropBounds.startY,
        cropBounds.endX,
        cropBounds.endY,
      );

      const resizeTarget = calculateResizeDimensions(
        cropBounds.width,
        cropBounds.height,
        targetImageSize.width,
        targetImageSize.height,
      );
      resized = resizeTarget
        ? await cropped.resizeAsync(resizeTarget.width, resizeTarget.height)
        : cropped;

      const savePath = await resized.saveToTemporaryFileAsync(
        'jpg',
        CAPTURE_JPEG_QUALITY,
      );
      onCapture(`file://${savePath}`);

      onComplete?.(); // 촬영 완료 콜백
    } catch (e: any) {
      logger.error(`Failed to capture photo. ${e.stack || e}`);

      showToast({ type: 'error', message: '사진 촬영에 실패했습니다.' });
    } finally {
      setIsProcessing(false);
      if (resized && resized !== cropped) resized.dispose();
      cropped?.dispose();
      if (normalizedImg && normalizedImg !== rawImg) normalizedImg.dispose();
      rawImg?.dispose();
      photo?.dispose();
    }
  }, [
    guideRect,
    isProcessing,
    onCapture,
    onComplete,
    photoOutput,
    showToast,
    viewfinderSize,
  ]);

  return {
    capturePhoto,
    isProcessing,
  };
};

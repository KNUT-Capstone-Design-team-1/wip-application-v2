import logger from '@utils/logger';
import { useState, useCallback } from 'react';
import { CameraPhotoOutput, Photo } from 'react-native-vision-camera';
import { targetImageSize } from '@constants/size';
import { useToast } from '@hooks/use_toast';
import { Image } from 'react-native-nitro-image';

// 카메라 촬영 동작에 필요한 콜백 속성 정의
interface UseCameraCaptureProps {
  photoOutput: CameraPhotoOutput;
  onCapture: (imageUri: string) => void; // 촬영 성공 시 이미지 URI를 전달받는 콜백
  onComplete?: () => void; // 촬영 후가공(Crop/Resize) 프로세스 완료 시 호출되는 콜백
}

// 카메라 렌더링, 사진 촬영 및 이미지 최적화(Crop & Resize) 로직을 관리하는 커스텀 Hook
export const useCameraCapture = ({
  photoOutput,
  onCapture,
  onComplete,
}: UseCameraCaptureProps) => {
  const [isProcessing, setIsProcessing] = useState(false);

  const { showToast } = useToast();

  // 실제 디바이스 카메라 사진 촬영 및 EXIF 기준 최적화(자르기, 크기 조정) 진행
  const capturePhoto = useCallback(async () => {
    if (!photoOutput || isProcessing) return;

    let photo: Photo | undefined,
      rawImg: Image | undefined,
      cropped: Image | undefined,
      resized: Image | undefined;
    try {
      setIsProcessing(true);
      photo = await photoOutput.capturePhoto({}, {});
      rawImg = await photo.toImageAsync();

      const { width: w, height: h } = rawImg;
      const side = Math.min(w, h) / 2;
      const startX = (w - side) / 2;
      const startY = (h - side) / 2;

      cropped = await rawImg.cropAsync(
        startX,
        startY,
        startX + side,
        startY + side,
      );
      resized =
        side > targetImageSize.width
          ? await cropped.resizeAsync(
              targetImageSize.width,
              targetImageSize.height,
            )
          : cropped;

      const savePath = await resized.saveToTemporaryFileAsync('jpg', 100);
      onCapture(`file://${savePath}`);

      onComplete?.(); // 촬영 완료 콜백
    } catch (e: any) {
      logger.error(`Failed to capture photo. ${e.stack || e}`);

      showToast({ type: 'error', message: '사진 촬영에 실패했습니다.' });
    } finally {
      setIsProcessing(false);
      if (resized && resized !== cropped) resized.dispose();
      cropped?.dispose();
      rawImg?.dispose();
      photo?.dispose();
    }
  }, [onCapture, onComplete, isProcessing, photoOutput, showToast]);

  return {
    capturePhoto,
    isProcessing,
  };
};

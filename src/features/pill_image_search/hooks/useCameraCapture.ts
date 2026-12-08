import logger from '@utils/logger';
import { useState, useCallback } from 'react';
import { CameraPhotoOutput, Photo } from 'react-native-vision-camera';
import { targetImageSize } from '@constants/size';
import { useToast } from '@hooks/use_toast';
import { Image } from 'react-native-nitro-image';

// 촬영된 이미지를 가이드라인에 맞게 크롭 및 리사이즈하는 헬퍼 함수
// const processCapturedImage = async (
//   uri: string,
//   actualWidth: number,
//   actualHeight: number,
// ) => {
//   const size = Math.min(actualWidth, actualHeight);
//   const needsResize = size / 2 >= targetImageSize.width;

//   if (needsResize) {
//     // 가이드라인이 targetImageSize 보다 클 때, 리사이즈 포함 최적화
//     const guideSize = size / 2;
//     const originX = (actualWidth - guideSize) / 2;
//     const originY = (actualHeight - guideSize) / 2;

//     return ImageManipulator.manipulate(uri)
//       .crop({
//         originX,
//         originY,
//         width: guideSize,
//         height: guideSize,
//       })
//       .resize({
//         width: targetImageSize.width,
//         height: targetImageSize.height,
//       })
//       .renderAsync();
//   }

//   // 가이드라인과 targetImageSize가 같을 때, 단순 크롭만 진행 (리사이즈 불필요)
//   const originX = (actualWidth - targetImageSize.width) / 2;
//   const originY = (actualHeight - targetImageSize.height) / 2;

//   return ImageManipulator.manipulate(uri)
//     .crop({
//       originX,
//       originY,
//       width: targetImageSize.width,
//       height: targetImageSize.height,
//     })
//     .renderAsync();
// };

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

      // // 이미지를 가이드라인에 맞게 최적화 (자르기/리사이징)
      // const renderImage = await processCapturedImage(
      //   uri,
      //   actualWidth,
      //   actualHeight,
      // );

      // const result = await renderImage.saveAsync({ compress: 1 });
      // const imageUri = result.uri;

      // onCapture(imageUri);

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
  }, [onCapture, onComplete, isProcessing]);

  return {
    capturePhoto,
    isProcessing,
  };
};

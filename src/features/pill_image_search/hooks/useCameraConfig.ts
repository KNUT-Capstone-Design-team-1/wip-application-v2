import { useCallback, useState } from 'react';
import { targetImageSize } from '@constants/size';

import {
  Size,
  useCameraDevice,
  usePhotoOutput,
} from 'react-native-vision-camera';
import { DimensionValue } from 'react-native';

// Camera 기기 설정, 포맷, 권한 및 뷰파인더 가이드라인 크기를 관리하는 커스텀 Hook
export const useCameraConfig = () => {
  const device = useCameraDevice('back');
  const photoOutput = usePhotoOutput({
    targetResolution: { width: 4000, height: 3000 },
    qualityPrioritization: 'balanced',
    quality: 1.0,
  });

  const [resolvedSize, setResolvedSize] = useState<Size | undefined>(undefined);

  const onConfigured = useCallback(() => {
    setResolvedSize(photoOutput.currentResolution);
  }, [photoOutput]);
  // 기기 포맷과 타겟 해상도에 맞춰 UI 뷰파인더 가이드라인 너비(%)를 계산하는 함수
  const getGuideWidth = useCallback((): DimensionValue => {
    if (!resolvedSize) {
      return '50%';
    }

    const isFormatLargeEnough =
      resolvedSize.height / 2 >= targetImageSize.width;

    if (isFormatLargeEnough) {
      return '50%';
    }

    const guidePercentage = (targetImageSize.width / resolvedSize.height) * 100;

    return `${guidePercentage}%`;
  }, [resolvedSize]);

  return { device, photoOutput, getGuideWidth, onConfigured };
};

import { useCallback, useState } from 'react';
import {
  Size,
  useCameraDevice,
  usePhotoOutput,
} from 'react-native-vision-camera';
import { DimensionValue } from 'react-native';

const MIN_OPTICAL_GUIDE_PX = 768;
const DEFAULT_GUIDE_RATIO = 0.5;
const MAX_GUIDE_RATIO = 0.7;

// Camera 기기 설정, 포맷, 권한 및 뷰파인더 가이드라인 크기를 관리하는 커스텀 Hook
export const useCameraConfig = () => {
  const device = useCameraDevice('back');
  const photoOutput = usePhotoOutput({
    targetResolution: { width: 4032, height: 3024 },
    qualityPrioritization: 'balanced',
    quality: 1.0,
  });

  const [resolvedSize, setResolvedSize] = useState<Size | undefined>(undefined);

  const onConfigured = useCallback(() => {
    setResolvedSize(photoOutput.currentResolution);
  }, [photoOutput]);

  // 기기 포맷에 맞춰 UI 뷰파인더 가이드라인 너비(%)를 계산하는 함수
  const getGuideWidth = useCallback((): DimensionValue => {
    if (!resolvedSize) {
      return '50%';
    }

    const minSide = Math.min(resolvedSize.width, resolvedSize.height);
    if (minSide <= 0 || minSide * DEFAULT_GUIDE_RATIO >= MIN_OPTICAL_GUIDE_PX) {
      return '50%';
    }

    const clampedRatio = Math.min(
      MAX_GUIDE_RATIO,
      MIN_OPTICAL_GUIDE_PX / minSide,
    );
    return `${Math.round(clampedRatio * 100)}%`;
  }, [resolvedSize]);

  return { device, photoOutput, getGuideWidth, onConfigured };
};

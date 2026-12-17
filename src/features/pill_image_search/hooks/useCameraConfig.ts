import { useCallback, useState } from 'react';
import {
  Size,
  useCameraDevice,
  usePhotoOutput,
} from 'react-native-vision-camera';
import { DimensionValue } from 'react-native';
import {
  CAMERA_MIN_RECOMMENDED_CROP_PX,
  calculateOpticalGuideRatio,
  type Size2D,
} from '../utils/cameraCropUtils';

const DEFAULT_GUIDE_RATIO = 0.5;
const MAX_GUIDE_RATIO = 0.7;

// Camera 기기 설정, 포맷, 권한 및 뷰파인더 가이드라인 크기를 관리하는 커스텀 Hook
export const useCameraConfig = () => {
  const device = useCameraDevice('back');
  const photoOutput = usePhotoOutput({
    // 가이드 비율(50%) 기준 크롭 결과물이 1536px에 근접하도록 4032x3024 유지,
    // 후처리 재저장(JPEG 90)에 맞춰 무압축 1.0 대신 0.9로 캡처·디코딩 지연 절감
    targetResolution: { width: 4032, height: 3024 },
    qualityPrioritization: 'balanced',
    quality: 0.9,
  });

  const [resolvedSize, setResolvedSize] = useState<Size | undefined>(undefined);

  const onConfigured = useCallback(() => {
    setResolvedSize(photoOutput.currentResolution);
  }, [photoOutput]);

  // 기기 포맷과 뷰파인더 cover 화면비를 반영해 UI 가이드라인 비율([0.5, 0.7])을 계산하는 함수
  const getGuideRatio = useCallback(
    (viewfinderSize?: Size2D | null): number =>
      calculateOpticalGuideRatio(resolvedSize, viewfinderSize ?? null, {
        minCropPx: CAMERA_MIN_RECOMMENDED_CROP_PX,
        defaultRatio: DEFAULT_GUIDE_RATIO,
        maxRatio: MAX_GUIDE_RATIO,
      }),
    [resolvedSize],
  );

  // 정수 % 문자열이 필요한 레이아웃 폴백용 (반내림으로 768px 미달 오탐이 생기지 않도록 올림 + 상한 클램핑)
  const getGuideWidth = useCallback(
    (viewfinderSize?: Size2D | null): DimensionValue => {
      const ratio = getGuideRatio(viewfinderSize);
      const pct = Math.min(
        Math.round(MAX_GUIDE_RATIO * 100),
        Math.ceil(ratio * 100),
      );
      return `${pct}%`;
    },
    [getGuideRatio],
  );

  return {
    device,
    photoOutput,
    resolvedSize,
    getGuideRatio,
    getGuideWidth,
    onConfigured,
  };
};

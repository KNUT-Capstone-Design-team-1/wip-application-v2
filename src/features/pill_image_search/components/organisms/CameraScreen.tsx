import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { type LayoutChangeEvent, StyleSheet, View } from 'react-native';
import {
  Gesture,
  GestureDetector,
  GestureHandlerRootView,
} from 'react-native-gesture-handler';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import { Camera, type CameraRef } from 'react-native-vision-camera';
import { useIsFocused, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useToast } from '@hooks/use_toast';
import logger from '@utils/logger';
import { px } from '@utils/responsive';
import { useCameraConfig } from '../../hooks/useCameraConfig';
import { useCameraCapture } from '../../hooks/useCameraCapture';
import { useCameraControls } from '../../hooks/useCameraControls';
import { usePillImageActions } from '../../hooks/usePillImageActions';
import {
  calculateCoverCropBounds,
  normalizePhotoSizeForViewfinder,
  resolveCameraQualityWarning,
} from '../../utils/cameraCropUtils';
import { isRecoverableCameraError } from '../../utils/cameraZoomUtils';
import { GuideWarningChip } from '../atoms/GuideWarningChip';
import { SpotlightDimOverlay } from '../atoms/SpotlightDimOverlay';
import { CameraTopBar } from '../molecules/CameraTopBar';
import { CameraZoomControl } from '../molecules/CameraZoomControl';
import { CameraFocusRing } from '../molecules/CameraFocusRing';
import { CameraCaptureBar } from '../molecules/CameraCaptureBar';
import { styles } from '../../styles/organisms/CameraScreen';

/**
 * A안 풀스크린 카메라 촬영 화면
 * - 국소 GestureHandlerRootView + 핀치 줌 / 탭 포커스
 * - 스포트라이트 딤 크롭 가이드 (useCameraConfig.getGuideWidth() 비율 1:1 정합)
 * - 셔터 플래시 블링크 + 상단 플로팅 점진적 슬롯
 */
const CameraScreen = () => {
  const router = useRouter();
  const isFocused = useIsFocused();
  const { showToast } = useToast();
  const cameraRef = useRef<CameraRef | null>(null);

  const {
    device,
    photoOutput,
    resolvedSize,
    getGuideRatio,
    getGuideWidth,
    onConfigured,
  } = useCameraConfig();
  const { handleCameraCapture } = usePillImageActions();
  const {
    displayZoom,
    zoomPresets,
    torchMode,
    cameraTorchMode,
    canUseTorch,
    focusPoint,
    focusKey,
    handleZoomPreset,
    toggleTorch,
    syncZoomBounds,
    handleSessionStarted,
    handleSessionStopped,
    pinchGesture,
    tapGesture,
  } = useCameraControls({ cameraRef, device, isFocused });

  const [viewfinderSize, setViewfinderSize] = useState<{
    width: number;
    height: number;
  } | null>(null);

  const flashOpacity = useSharedValue(0);
  const flashStyle = useAnimatedStyle(() => ({
    opacity: flashOpacity.get(),
  }));

  useEffect(() => {
    if (!device) {
      showToast({
        type: 'error',
        message: '카메라를 실행할 수 없습니다.',
      });
      router.back();
    }
  }, [device, router, showToast]);

  const handleClose = useCallback(() => {
    router.back();
  }, [router]);

  const handleCameraConfigured = useCallback(() => {
    onConfigured();
    syncZoomBounds();
  }, [onConfigured, syncZoomBounds]);

  const handleCameraError = useCallback(
    (error: Error) => {
      if (isRecoverableCameraError(error)) {
        logger.warn(
          `[CAMERA] Ignored transient error: ${error?.message || error}`,
        );
        return;
      }
      logger.error(`[CAMERA] Session error: ${error?.stack || error}`);
      showToast({
        type: 'error',
        message: '카메라를 실행할 수 없습니다.',
      });
      router.back();
    },
    [router, showToast],
  );

  const rawGuideWidth = getGuideWidth(viewfinderSize);
  const guideRatio = getGuideRatio(viewfinderSize);
  const cropSide = viewfinderSize
    ? Math.min(viewfinderSize.width * guideRatio, viewfinderSize.height * 0.72)
    : 0;
  const cropX = viewfinderSize ? (viewfinderSize.width - cropSide) / 2 : 0;
  const cropY = viewfinderSize ? (viewfinderSize.height - cropSide) / 2 : 0;

  const guideRect = useMemo(
    () =>
      viewfinderSize && cropSide > 0
        ? { x: cropX, y: cropY, width: cropSide, height: cropSide }
        : null,
    [cropSide, cropX, cropY, viewfinderSize],
  );

  const expectedCropPx = useMemo(() => {
    if (!resolvedSize || !viewfinderSize || !guideRect) {
      return null;
    }
    const normalizedPhoto = normalizePhotoSizeForViewfinder(
      resolvedSize,
      viewfinderSize,
    );
    const bounds = calculateCoverCropBounds(
      normalizedPhoto,
      viewfinderSize,
      guideRect,
    );
    return Math.min(bounds.width, bounds.height);
  }, [guideRect, resolvedSize, viewfinderSize]);

  const cameraQualityWarning = resolveCameraQualityWarning(
    expectedCropPx,
    displayZoom,
  );
  const cameraWarningMessage =
    cameraQualityWarning === 'low_resolution'
      ? '카메라 해상도가 낮아 인식률이 떨어질 수 있어요.'
      : cameraQualityWarning === 'high_zoom'
        ? '고배율 줌은 화질이 낮아질 수 있어요 · 가까이 촬영해 주세요.'
        : null;
  // 2줄 줄바꿈 시에도 하단 CameraZoomControl과 겹치지 않도록 뷰파인더 하단 여백(px(108)) 안쪽으로 클램핑
  const cameraWarningChipTop =
    viewfinderSize && cropSide > 0
      ? Math.min(
          cropY + cropSide + px(12),
          Math.max(px(8), viewfinderSize.height - px(108)),
        )
      : undefined;

  const { capturePhoto, isProcessing } = useCameraCapture({
    photoOutput,
    viewfinderSize,
    guideRect,
    onCapture: handleCameraCapture,
  });

  const handleShutterPress = useCallback(() => {
    flashOpacity.set(
      withSequence(
        withTiming(0.72, { duration: 40 }),
        withTiming(0, { duration: 180 }),
      ),
    );
    capturePhoto();
  }, [capturePhoto, flashOpacity]);

  const handleViewfinderLayout = useCallback((e: LayoutChangeEvent) => {
    const { width, height } = e.nativeEvent.layout;
    setViewfinderSize((prev) =>
      prev && prev.width === width && prev.height === height
        ? prev
        : { width, height },
    );
  }, []);

  const cameraOutputs = useMemo(() => [photoOutput], [photoOutput]);
  const composedGesture = useMemo(
    () => Gesture.Simultaneous(pinchGesture, tapGesture),
    [pinchGesture, tapGesture],
  );

  if (!device) {
    return null;
  }

  return (
    <GestureHandlerRootView
      style={styles.container}
      pointerEvents={isProcessing ? 'none' : 'auto'}
    >
      <StatusBar style="light" />

      {/* 풀스크린 뷰파인더 + 제스처 영역 */}
      <View style={styles.viewfinderWrapper}>
        <GestureDetector gesture={composedGesture}>
          <View style={styles.guideOverlay} onLayout={handleViewfinderLayout}>
            <Camera
              ref={cameraRef}
              style={StyleSheet.absoluteFill}
              device={device}
              isActive={isFocused}
              outputs={cameraOutputs}
              resizeMode="cover"
              implementationMode="performance"
              torchMode={cameraTorchMode}
              enableNativeTapToFocusGesture={false}
              onConfigured={handleCameraConfigured}
              onStarted={handleSessionStarted}
              onStopped={handleSessionStopped}
              onError={handleCameraError}
              pointerEvents="none"
            />

            {/* 스포트라이트 딤 오버레이 (4방향 View 패널로 SVG Mask 합성 비용 제거) */}
            {viewfinderSize && cropSide > 0 && (
              <SpotlightDimOverlay
                cutoutX={cropX}
                cutoutY={cropY}
                cutoutSize={cropSide}
                opacity={0.38}
              />
            )}

            {/* 중앙 촬영 규격 가이드 코너 프레임 */}
            <View
              pointerEvents="none"
              style={[
                styles.guideView,
                cropSide > 0
                  ? { width: cropSide, height: cropSide }
                  : { width: rawGuideWidth },
              ]}
            >
              <View style={[styles.guideCorner, styles.topLeft]} />
              <View style={[styles.guideCorner, styles.topRight]} />
              <View style={[styles.guideCorner, styles.bottomLeft]} />
              <View style={[styles.guideCorner, styles.bottomRight]} />
            </View>

            {/* 저해상도 기기 / 고배율 디지털 줌 경고 Chip */}
            {cameraWarningMessage && (
              <GuideWarningChip
                message={cameraWarningMessage}
                top={cameraWarningChipTop}
                testID="camera-quality-warning-chip"
              />
            )}

            {/* 탭 투 포커스 링 */}
            <CameraFocusRing point={focusPoint} focusKey={focusKey} />

            {/* 셔터 플래시 블링크 */}
            <Animated.View
              pointerEvents="none"
              style={[styles.shutterFlash, flashStyle]}
            />
          </View>
        </GestureDetector>

        {/* 상단 플로팅 바 (GestureDetector 바깥 배치로 터치 간섭 차단) */}
        <CameraTopBar
          onClose={handleClose}
          torchMode={torchMode}
          canUseTorch={canUseTorch}
          onToggleTorch={toggleTorch}
        />

        {/* 뷰파인더 하단 줌 배율 컨트롤 */}
        <CameraZoomControl
          presets={zoomPresets}
          displayZoom={displayZoom}
          onSelectPreset={handleZoomPreset}
        />
      </View>

      {/* 하단 셔터 + 완료 바 */}
      <CameraCaptureBar
        onCapture={handleShutterPress}
        onClose={handleClose}
        isProcessing={isProcessing}
      />
    </GestureHandlerRootView>
  );
};

export default CameraScreen;

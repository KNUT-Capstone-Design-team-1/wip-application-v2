import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  type LayoutChangeEvent,
  Modal,
  Pressable,
  StyleSheet,
  View,
  useWindowDimensions,
} from 'react-native';
import {
  Gesture,
  GestureDetector,
  GestureHandlerRootView,
} from 'react-native-gesture-handler';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { useImage } from 'expo-image';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { X } from 'lucide-react-native';
import { Image } from '@components/common/CustomImage';
import { BaseText } from '@components/common/BaseText';
import { COLOR } from '@constants/color';
import { useToast } from '@hooks/use_toast';
import logger from '@utils/logger';
import { fontPx, px } from '@utils/responsive';
import { GuideWarningChip } from '../atoms/GuideWarningChip';
import { SpotlightDimOverlay } from '../atoms/SpotlightDimOverlay';
import { useImageCropModalStore } from '../../store/image_crop_modal_store';
import { usePillImageActions } from '../../hooks/usePillImageActions';
import {
  calculateCropMetrics,
  calculateOneFingerZoomScale,
  clampPanForAngle,
  computeFreeAngleCropSpec,
  getGestureTimestampMs,
  getMinScaleForAngle,
  normalizeSignedAngle,
  resolveCropQualityWarning,
  type CropQualityWarning,
  type FreeAngleCropSpec,
} from '../../utils/imageCropMath';
import {
  cropAndNormalizeImage,
  getNormalizedImageDimensions,
} from '../../utils/imageCropProcessor';
import { styles } from '../../styles/organisms/ImageCropModal';

const DOUBLE_TAP_WINDOW_MS = 320;
const DOUBLE_TAP_MAX_DIST_SQ = 44 * 44;
const ROTATION_DEADZONE_DEG = 3;
// 48MP 원본 GPU 텍스처 적재를 방지하면서 3~5배 확대 시에도 각인 선명도를 유지하는 프리뷰 상한
const PREVIEW_IMAGE_LOAD_OPTIONS = {
  maxWidth: 2048,
  maxHeight: 2048,
};

interface CropStageProps {
  uri: string;
  imageWidth: number;
  imageHeight: number;
  cropSize: number;
  stageSize: { width: number; height: number } | null;
  confirmLabel: string;
  bottomInset: number;
  isSaving: boolean;
  onStageLayout: (e: LayoutChangeEvent) => void;
  onCancel: () => void;
  onConfirm: (cropSpec: FreeAngleCropSpec) => void;
}

const CropStage: React.FC<CropStageProps> = ({
  uri,
  imageWidth,
  imageHeight,
  cropSize,
  stageSize,
  confirmLabel,
  bottomInset,
  isSaving,
  onStageLayout,
  onCancel,
  onConfirm,
}) => {
  const metrics = useMemo(
    () => calculateCropMetrics(imageWidth, imageHeight, cropSize),
    [cropSize, imageHeight, imageWidth],
  );
  const previewImage = useImage(uri, PREVIEW_IMAGE_LOAD_OPTIONS);
  const [qualityWarning, setQualityWarning] = useState<CropQualityWarning>(() =>
    resolveCropQualityWarning(metrics.imgMinSide, 1),
  );

  // 제스처 종료 시점에만 768px 권장 해상도 미만 여부를 갱신해 60fps 제스처 성능 유지
  const syncQualityWarning = useCallback(
    (nextScale: number) => {
      const next = resolveCropQualityWarning(metrics.imgMinSide, nextScale);
      setQualityWarning((prev) => (prev === next ? prev : next));
    },
    [metrics.imgMinSide],
  );

  const rotation = useSharedValue(0);
  const savedRotation = useSharedValue(0);
  const scale = useSharedValue(1);
  const savedScale = useSharedValue(1);
  const translateX = useSharedValue(0);
  const translateY = useSharedValue(0);
  const savedTranslateX = useSharedValue(0);
  const savedTranslateY = useSharedValue(0);
  const gridOpacity = useSharedValue(0);
  const lastTapTime = useSharedValue(0);
  const lastTapX = useSharedValue(0);
  const lastTapY = useSharedValue(0);
  const isOneFingerZooming = useSharedValue(false);
  const oneFingerStartScale = useSharedValue(1);
  const oneFingerStartTx = useSharedValue(0);
  const oneFingerStartTy = useSharedValue(0);

  const composedGesture = useMemo(() => {
    const pinchGesture = Gesture.Pinch()
      .onBegin(() => {
        isOneFingerZooming.set(false);
        lastTapTime.set(0);
        gridOpacity.set(withTiming(0.35, { duration: 120 }));
      })
      .onStart(() => {
        savedScale.set(scale.get());
      })
      .onUpdate((e) => {
        const minScale = getMinScaleForAngle(rotation.get());
        const effMax = Math.max(minScale, metrics.maxScale);
        const nextScale = Math.min(
          effMax * 1.15,
          Math.max(minScale * 0.88, savedScale.get() * e.scale),
        );
        scale.set(nextScale);
      })
      .onEnd(() => {
        const deg = rotation.get();
        const minScale = getMinScaleForAngle(deg);
        const effMax = Math.max(minScale, metrics.maxScale);
        const clampedScale = Math.min(effMax, Math.max(minScale, scale.get()));
        scale.set(withSpring(clampedScale));
        savedScale.set(clampedScale);

        const clamped = clampPanForAngle(
          translateX.get(),
          translateY.get(),
          metrics.baseRenderedWidth,
          metrics.baseRenderedHeight,
          cropSize,
          clampedScale,
          deg,
        );
        translateX.set(withSpring(clamped.translateX));
        translateY.set(withSpring(clamped.translateY));
        savedTranslateX.set(clamped.translateX);
        savedTranslateY.set(clamped.translateY);
        scheduleOnRN(syncQualityWarning, clampedScale);
      })
      .onFinalize(() => {
        gridOpacity.set(withTiming(0, { duration: 220 }));
      });

    const rotationGesture = Gesture.Rotation()
      .onBegin(() => {
        isOneFingerZooming.set(false);
        lastTapTime.set(0);
        gridOpacity.set(withTiming(0.35, { duration: 120 }));
      })
      .onStart(() => {
        savedRotation.set(rotation.get());
      })
      .onUpdate((e) => {
        const rawDeltaDeg = (e.rotation * 180) / Math.PI;
        let deltaDeg = 0;
        if (Math.abs(rawDeltaDeg) > ROTATION_DEADZONE_DEG) {
          deltaDeg =
            rawDeltaDeg > 0
              ? rawDeltaDeg - ROTATION_DEADZONE_DEG
              : rawDeltaDeg + ROTATION_DEADZONE_DEG;
        }
        const nextDeg = savedRotation.get() + deltaDeg;
        rotation.set(nextDeg);

        // 임의 각도 회전 시 검은 모서리가 생기지 않도록 최소 확대 배율 자동 보정
        const minScale = getMinScaleForAngle(nextDeg);
        const currentScale = Math.max(minScale, scale.get());
        if (scale.get() < minScale) {
          scale.set(minScale);
          savedScale.set(minScale);
        }

        const clamped = clampPanForAngle(
          translateX.get(),
          translateY.get(),
          metrics.baseRenderedWidth,
          metrics.baseRenderedHeight,
          cropSize,
          currentScale,
          nextDeg,
        );
        translateX.set(clamped.translateX);
        translateY.set(clamped.translateY);
      })
      .onEnd(() => {
        const normalized = normalizeSignedAngle(rotation.get());
        rotation.set(normalized);
        savedRotation.set(normalized);

        const minScale = getMinScaleForAngle(normalized);
        const effMax = Math.max(minScale, metrics.maxScale);
        const clampedScale = Math.min(effMax, Math.max(minScale, scale.get()));
        scale.set(withSpring(clampedScale));
        savedScale.set(clampedScale);

        const clamped = clampPanForAngle(
          translateX.get(),
          translateY.get(),
          metrics.baseRenderedWidth,
          metrics.baseRenderedHeight,
          cropSize,
          clampedScale,
          normalized,
        );
        translateX.set(withSpring(clamped.translateX));
        translateY.set(withSpring(clamped.translateY));
        savedTranslateX.set(clamped.translateX);
        savedTranslateY.set(clamped.translateY);
        scheduleOnRN(syncQualityWarning, clampedScale);
      })
      .onFinalize(() => {
        gridOpacity.set(withTiming(0, { duration: 220 }));
      });

    const panGesture = Gesture.Pan()
      .maxPointers(1)
      .minDistance(8)
      .onBegin((e) => {
        gridOpacity.set(withTiming(0.35, { duration: 120 }));
        const dt = getGestureTimestampMs() - lastTapTime.get();
        const dx = e.x - lastTapX.get();
        const dy = e.y - lastTapY.get();
        if (
          dt > 0 &&
          dt <= DOUBLE_TAP_WINDOW_MS &&
          dx * dx + dy * dy <= DOUBLE_TAP_MAX_DIST_SQ
        ) {
          isOneFingerZooming.set(true);
          oneFingerStartScale.set(scale.get());
          oneFingerStartTx.set(translateX.get());
          oneFingerStartTy.set(translateY.get());
        } else {
          isOneFingerZooming.set(false);
        }
      })
      .onStart(() => {
        if (isOneFingerZooming.get()) {
          lastTapTime.set(0);
        } else {
          savedTranslateX.set(translateX.get());
          savedTranslateY.set(translateY.get());
        }
      })
      .onUpdate((e) => {
        const deg = rotation.get();
        const minScale = getMinScaleForAngle(deg);
        const effMax = Math.max(minScale, metrics.maxScale);

        if (isOneFingerZooming.get()) {
          const nextScale = calculateOneFingerZoomScale(
            oneFingerStartScale.get(),
            e.translationY,
            minScale,
            effMax,
          );
          const scaleRatio =
            nextScale / Math.max(0.001, oneFingerStartScale.get());
          const clamped = clampPanForAngle(
            oneFingerStartTx.get() * scaleRatio,
            oneFingerStartTy.get() * scaleRatio,
            metrics.baseRenderedWidth,
            metrics.baseRenderedHeight,
            cropSize,
            Math.max(minScale, nextScale),
            deg,
          );
          scale.set(nextScale);
          translateX.set(clamped.translateX);
          translateY.set(clamped.translateY);
          return;
        }

        const currentScale = Math.max(minScale, scale.get());
        const clamped = clampPanForAngle(
          savedTranslateX.get() + e.translationX,
          savedTranslateY.get() + e.translationY,
          metrics.baseRenderedWidth,
          metrics.baseRenderedHeight,
          cropSize,
          currentScale,
          deg,
        );
        translateX.set(clamped.translateX);
        translateY.set(clamped.translateY);
      })
      .onEnd(() => {
        if (isOneFingerZooming.get()) {
          const deg = rotation.get();
          const minScale = getMinScaleForAngle(deg);
          const effMax = Math.max(minScale, metrics.maxScale);
          const clampedScale = Math.min(
            effMax,
            Math.max(minScale, scale.get()),
          );
          const scaleRatio =
            clampedScale / Math.max(0.001, oneFingerStartScale.get());
          const clamped = clampPanForAngle(
            oneFingerStartTx.get() * scaleRatio,
            oneFingerStartTy.get() * scaleRatio,
            metrics.baseRenderedWidth,
            metrics.baseRenderedHeight,
            cropSize,
            clampedScale,
            deg,
          );

          scale.set(withSpring(clampedScale));
          savedScale.set(clampedScale);
          translateX.set(withSpring(clamped.translateX));
          translateY.set(withSpring(clamped.translateY));
          savedTranslateX.set(clamped.translateX);
          savedTranslateY.set(clamped.translateY);
          isOneFingerZooming.set(false);
          lastTapTime.set(0);
          scheduleOnRN(syncQualityWarning, clampedScale);
        } else {
          savedTranslateX.set(translateX.get());
          savedTranslateY.set(translateY.get());
        }
      })
      .onFinalize(() => {
        isOneFingerZooming.set(false);
        gridOpacity.set(withTiming(0, { duration: 220 }));
      });

    const tapGesture = Gesture.Tap()
      .maxDuration(260)
      .maxDistance(12)
      .onEnd((e, success) => {
        if (!success) return;
        const now = getGestureTimestampMs();
        const dt = now - lastTapTime.get();
        const dx = e.x - lastTapX.get();
        const dy = e.y - lastTapY.get();
        if (
          dt > 0 &&
          dt <= DOUBLE_TAP_WINDOW_MS &&
          dx * dx + dy * dy <= DOUBLE_TAP_MAX_DIST_SQ
        ) {
          rotation.set(0);
          savedRotation.set(0);
          scale.set(withSpring(1));
          savedScale.set(1);
          translateX.set(withSpring(0));
          translateY.set(withSpring(0));
          savedTranslateX.set(0);
          savedTranslateY.set(0);
          lastTapTime.set(0);
          scheduleOnRN(syncQualityWarning, 1);
        } else {
          lastTapTime.set(now);
          lastTapX.set(e.x);
          lastTapY.set(e.y);
        }
      });

    return Gesture.Simultaneous(
      pinchGesture,
      rotationGesture,
      panGesture,
      tapGesture,
    );
  }, [
    cropSize,
    gridOpacity,
    isOneFingerZooming,
    lastTapTime,
    lastTapX,
    lastTapY,
    metrics.baseRenderedHeight,
    metrics.baseRenderedWidth,
    metrics.maxScale,
    oneFingerStartScale,
    oneFingerStartTx,
    oneFingerStartTy,
    rotation,
    savedRotation,
    savedScale,
    savedTranslateX,
    savedTranslateY,
    scale,
    syncQualityWarning,
    translateX,
    translateY,
  ]);

  const animatedImageStyle = useAnimatedStyle(() => ({
    transform: [
      { translateX: translateX.get() },
      { translateY: translateY.get() },
      { scale: scale.get() },
      { rotate: `${rotation.get()}deg` },
    ],
  }));

  const animatedGridStyle = useAnimatedStyle(() => ({
    opacity: gridOpacity.get(),
  }));

  const maskHoleX = stageSize ? (stageSize.width - cropSize) / 2 : 0;
  const maskHoleY = stageSize ? (stageSize.height - cropSize) / 2 : 0;
  const warningChipTop = stageSize
    ? Math.min(
        maskHoleY + cropSize + px(12),
        Math.max(px(8), stageSize.height - px(52)),
      )
    : undefined;

  const warningMessage =
    qualityWarning === 'low_source'
      ? metrics.isLowResolution
        ? '저해상도 이미지는 확대가 제한되며 인식률이 낮을 수 있어요.'
        : '해상도가 낮아 인식률이 떨어질 수 있어요.'
      : qualityWarning === 'over_zoomed'
        ? '과도한 확대로 인식률이 낮아질 수 있어요.'
        : null;

  const handleConfirmPress = () => {
    const cropSpec = computeFreeAngleCropSpec(metrics, cropSize, {
      scale: scale.get(),
      translateX: translateX.get(),
      translateY: translateY.get(),
      rotationDeg: rotation.get(),
    });
    onConfirm(cropSpec);
  };

  return (
    <>
      <GestureDetector gesture={composedGesture}>
        <View
          style={styles.stageArea}
          onLayout={onStageLayout}
          testID="crop-stage-area"
        >
          <Animated.View style={[styles.imageWrapper, animatedImageStyle]}>
            <Image
              source={previewImage ?? { uri }}
              allowDownscaling={!previewImage}
              style={{
                width: metrics.baseRenderedWidth,
                height: metrics.baseRenderedHeight,
              }}
              contentFit="fill"
            />
          </Animated.View>

          {stageSize && (
            <SpotlightDimOverlay
              cutoutX={maskHoleX}
              cutoutY={maskHoleY}
              cutoutSize={cropSize}
              opacity={0.58}
            />
          )}

          {/* 노란색 코너 L-브래킷 가이드 + 조작 중 삼분할 보조선 */}
          <View
            pointerEvents="none"
            style={[
              styles.cropFrameOverlay,
              { width: cropSize, height: cropSize },
            ]}
          >
            <Animated.View
              pointerEvents="none"
              style={[StyleSheet.absoluteFill, animatedGridStyle]}
            >
              <View style={[styles.gridLineVertical, { left: '33.33%' }]} />
              <View style={[styles.gridLineVertical, { left: '66.66%' }]} />
              <View style={[styles.gridLineHorizontal, { top: '33.33%' }]} />
              <View style={[styles.gridLineHorizontal, { top: '66.66%' }]} />
            </Animated.View>

            <View style={[styles.cropCorner, styles.topLeft]} />
            <View style={[styles.cropCorner, styles.topRight]} />
            <View style={[styles.cropCorner, styles.bottomLeft]} />
            <View style={[styles.cropCorner, styles.bottomRight]} />
          </View>

          {stageSize && warningMessage && (
            <GuideWarningChip
              message={warningMessage}
              top={warningChipTop}
              testID="crop-quality-warning-chip"
            />
          )}
        </View>
      </GestureDetector>

      <View
        style={[
          styles.footer,
          { paddingBottom: Math.max(bottomInset, px(16)) },
        ]}
      >
        <BaseText size={13} weight="medium" style={styles.guideCaption}>
          두 손가락으로 회전·확대하거나 프레임에 맞춰 이동해 주세요
        </BaseText>
        <View style={styles.buttonRow}>
          <Pressable
            onPress={onCancel}
            disabled={isSaving}
            style={styles.cancelButton}
            accessibilityRole="button"
            accessibilityLabel="편집 취소"
          >
            <BaseText size={15} weight="bold" style={styles.cancelButtonText}>
              취소
            </BaseText>
          </Pressable>
          <Pressable
            onPress={handleConfirmPress}
            disabled={isSaving}
            style={[
              styles.confirmButton,
              isSaving && styles.confirmButtonDisabled,
            ]}
            accessibilityRole="button"
            accessibilityLabel={confirmLabel}
          >
            {isSaving ? (
              <ActivityIndicator size="small" color={COLOR['white']} />
            ) : (
              <BaseText
                size={15}
                weight="bold"
                style={styles.confirmButtonText}
              >
                {confirmLabel}
              </BaseText>
            )}
          </Pressable>
        </View>
      </View>
    </>
  );
};

/**
 * 앨범/파일 탐색기 공통 통합 1:1 크롭·회전·리사이즈 모달
 * - 2장 동시 선택 시 앞면(1/2) → 뒷면(2/2) 순차 편집 지원
 * - Two-Finger 자유 각도 회전 / 핀치 줌 / 원핑거 줌(더블탭+드래그) / 더블탭 리셋 지원
 * - expo-image-manipulator를 통해 EXIF 정규화 → 회전 → 크롭 → 최대 1536px 리사이즈 수행
 */
const ImageCropModal = () => {
  const isOpen = useImageCropModalStore((state) => state.isOpen);
  const items = useImageCropModalStore((state) => state.items);
  const currentIndex = useImageCropModalStore((state) => state.currentIndex);
  const advanceCropQueue = useImageCropModalStore(
    (state) => state.advanceCropQueue,
  );
  const closeCropModal = useImageCropModalStore(
    (state) => state.closeCropModal,
  );

  const { handleCropComplete } = usePillImageActions();
  const { showToast } = useToast();
  const insets = useSafeAreaInsets();
  const { width: winWidth, height: winHeight } = useWindowDimensions();

  const currentItem = isOpen ? (items[currentIndex] ?? null) : null;
  const currentKey = currentItem ? `${currentIndex}:${currentItem.uri}` : '';

  const [fetchedDims, setFetchedDims] = useState<{
    uri: string;
    width: number;
    height: number;
  } | null>(null);
  const [stageSize, setStageSize] = useState<{
    width: number;
    height: number;
  } | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  const imageSize = useMemo(() => {
    if (!currentItem) return null;
    if (currentItem.width && currentItem.height) {
      return { width: currentItem.width, height: currentItem.height };
    }
    if (fetchedDims && fetchedDims.uri === currentItem.uri) {
      return { width: fetchedDims.width, height: fetchedDims.height };
    }
    return null;
  }, [currentItem, fetchedDims]);

  useEffect(() => {
    if (!isOpen || !currentItem) return;
    if (currentItem.width && currentItem.height) return;

    let cancelled = false;
    getNormalizedImageDimensions(currentItem.uri)
      .then((dims) => {
        if (!cancelled) {
          setFetchedDims({
            uri: currentItem.uri,
            width: dims.width,
            height: dims.height,
          });
        }
      })
      .catch((e) => {
        logger.error(`Failed to inspect selected image: ${e?.stack || e}`);
        if (!cancelled) {
          showToast({
            type: 'error',
            message: '이미지를 불러올 수 없습니다.',
          });
          closeCropModal();
        }
      });

    return () => {
      cancelled = true;
    };
  }, [closeCropModal, currentItem, isOpen, showToast]);

  const handleStageLayout = useCallback((e: LayoutChangeEvent) => {
    const { width, height } = e.nativeEvent.layout;
    setStageSize((prev) =>
      prev && prev.width === width && prev.height === height
        ? prev
        : { width, height },
    );
  }, []);

  const handleClose = useCallback(() => {
    if (isSaving) return;
    closeCropModal();
  }, [closeCropModal, isSaving]);

  const handleConfirm = useCallback(
    async (cropSpec: FreeAngleCropSpec) => {
      if (!currentItem || isSaving) return;
      try {
        setIsSaving(true);
        const outputUri = await cropAndNormalizeImage({
          uri: currentItem.uri,
          cropSpec,
          sourceSize: imageSize ?? undefined,
        });
        handleCropComplete(currentItem.side, outputUri);
        advanceCropQueue();
      } catch (e: any) {
        logger.error(`Failed to crop image: ${e?.stack || e}`);
        showToast({
          type: 'error',
          message: '이미지 편집에 실패했습니다.',
        });
      } finally {
        setIsSaving(false);
      }
    },
    [
      advanceCropQueue,
      currentItem,
      handleCropComplete,
      imageSize,
      isSaving,
      showToast,
    ],
  );

  const cropSize = useMemo(() => {
    if (stageSize) {
      return Math.max(
        180,
        // 가이드라인 하단 경고 Chip 배치 공간을 상·하 균등 확보
        Math.min(stageSize.width - px(32), stageSize.height - px(88), px(420)),
      );
    }
    return Math.max(
      180,
      Math.min(winWidth - px(48), winHeight * 0.52, px(420)),
    );
  }, [stageSize, winHeight, winWidth]);

  if (!isOpen || !currentItem) {
    return null;
  }

  const titleText =
    currentItem.side === 'front' ? '앞면 사진 자르기' : '뒷면 사진 자르기';
  const hasMultipleSteps = items.length > 1;
  const hasNextStep = currentIndex + 1 < items.length;
  const confirmLabel = hasNextStep ? '다음' : '적용하기';

  return (
    <Modal
      visible={isOpen}
      animationType="fade"
      statusBarTranslucent
      onRequestClose={handleClose}
    >
      <GestureHandlerRootView style={styles.root}>
        <View
          style={[
            styles.header,
            { paddingTop: Math.max(insets.top, px(14)) + px(4) },
          ]}
        >
          <Pressable
            onPress={handleClose}
            disabled={isSaving}
            style={styles.headerButton}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel="닫기"
          >
            <X size={fontPx(20)} color={COLOR['white']} />
          </Pressable>

          <View style={styles.headerCenter}>
            <BaseText size={16} weight="bold" style={styles.headerTitle}>
              {titleText}
            </BaseText>
            {hasMultipleSteps && (
              <View style={styles.stepBadge}>
                <BaseText size={12} weight="bold" style={styles.stepBadgeText}>
                  {currentIndex + 1} / {items.length}
                </BaseText>
              </View>
            )}
          </View>

          <View style={styles.headerSpacer} />
        </View>

        {imageSize ? (
          <CropStage
            key={`${currentKey}-${imageSize.width}x${imageSize.height}`}
            uri={currentItem.uri}
            imageWidth={imageSize.width}
            imageHeight={imageSize.height}
            cropSize={cropSize}
            stageSize={stageSize}
            confirmLabel={confirmLabel}
            bottomInset={insets.bottom}
            isSaving={isSaving}
            onStageLayout={handleStageLayout}
            onCancel={handleClose}
            onConfirm={handleConfirm}
          />
        ) : (
          <>
            <View style={styles.stageArea} onLayout={handleStageLayout}>
              <View style={styles.loadingBox}>
                <ActivityIndicator size="large" color={COLOR['guide']} />
                <BaseText size={13} weight="medium" style={styles.loadingText}>
                  이미지를 불러오는 중입니다...
                </BaseText>
              </View>
            </View>
            <View
              style={[
                styles.footer,
                { paddingBottom: Math.max(insets.bottom, px(16)) },
              ]}
            >
              <BaseText size={13} weight="medium" style={styles.guideCaption}>
                두 손가락으로 회전·확대하거나 프레임에 맞춰 이동해 주세요
              </BaseText>
              <View style={styles.buttonRow}>
                <Pressable
                  onPress={handleClose}
                  style={styles.cancelButton}
                  accessibilityRole="button"
                  accessibilityLabel="편집 취소"
                >
                  <BaseText
                    size={15}
                    weight="bold"
                    style={styles.cancelButtonText}
                  >
                    취소
                  </BaseText>
                </Pressable>
                <View
                  style={[styles.confirmButton, styles.confirmButtonDisabled]}
                >
                  <BaseText
                    size={15}
                    weight="bold"
                    style={styles.confirmButtonText}
                  >
                    {confirmLabel}
                  </BaseText>
                </View>
              </View>
            </View>
          </>
        )}
      </GestureHandlerRootView>
    </Modal>
  );
};

export default ImageCropModal;

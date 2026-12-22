import React, { useCallback, useMemo } from 'react';
import {
  Modal,
  Pressable,
  TouchableOpacity,
  useWindowDimensions,
  View,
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
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { X } from 'lucide-react-native';
import { Image } from '@components/common/CustomImage';
import { BaseText } from '@components/common/BaseText';
import { COLOR } from '@constants/color';
import { fontPx, px } from '@utils/responsive';
import {
  usePillImageStore,
  type ImageSide,
} from '../../store/pill_image_store';
import {
  calculateOneFingerZoomScale,
  getGestureTimestampMs,
} from '../../utils/imageCropMath';
import { styles } from '../../styles/organisms/ImageDetailModal';

const MIN_SCALE = 1;
const MAX_SCALE = 4;
const DOUBLE_TAP_SCALE = 2.5;
const DOUBLE_TAP_WINDOW_MS = 320;
const DOUBLE_TAP_MAX_DIST_SQ = 44 * 44;

interface ZoomableStageProps {
  uri: string;
  stageSize: number;
}

const ZoomableStage: React.FC<ZoomableStageProps> = ({ uri, stageSize }) => {
  const scale = useSharedValue(MIN_SCALE);
  const savedScale = useSharedValue(MIN_SCALE);
  const translateX = useSharedValue(0);
  const translateY = useSharedValue(0);
  const savedTranslateX = useSharedValue(0);
  const savedTranslateY = useSharedValue(0);
  const lastTapTime = useSharedValue(0);
  const lastTapX = useSharedValue(0);
  const lastTapY = useSharedValue(0);
  const isOneFingerZooming = useSharedValue(false);
  const oneFingerStartScale = useSharedValue(MIN_SCALE);
  const oneFingerStartTx = useSharedValue(0);
  const oneFingerStartTy = useSharedValue(0);

  const composedGesture = useMemo(() => {
    const pinchGesture = Gesture.Pinch()
      .onBegin(() => {
        isOneFingerZooming.set(false);
        lastTapTime.set(0);
      })
      .onStart(() => {
        savedScale.set(scale.get());
      })
      .onUpdate((e) => {
        const nextScale = Math.min(
          MAX_SCALE,
          Math.max(0.85, savedScale.get() * e.scale),
        );
        scale.set(nextScale);
      })
      .onEnd(() => {
        const currentScale = scale.get();
        if (currentScale <= MIN_SCALE) {
          scale.set(withSpring(MIN_SCALE));
          savedScale.set(MIN_SCALE);
          translateX.set(withSpring(0));
          translateY.set(withSpring(0));
          savedTranslateX.set(0);
          savedTranslateY.set(0);
        } else {
          savedScale.set(currentScale);
          const maxOffset = ((currentScale - 1) * stageSize) / 2;
          const clampedX = Math.max(
            -maxOffset,
            Math.min(maxOffset, translateX.get()),
          );
          const clampedY = Math.max(
            -maxOffset,
            Math.min(maxOffset, translateY.get()),
          );
          translateX.set(withSpring(clampedX));
          translateY.set(withSpring(clampedY));
          savedTranslateX.set(clampedX);
          savedTranslateY.set(clampedY);
        }
      });

    const panGesture = Gesture.Pan()
      .maxPointers(1)
      .minDistance(8)
      .onBegin((e) => {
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
        if (isOneFingerZooming.get()) {
          const nextScale = calculateOneFingerZoomScale(
            oneFingerStartScale.get(),
            e.translationY,
            MIN_SCALE,
            MAX_SCALE,
          );
          const scaleRatio =
            nextScale / Math.max(0.001, oneFingerStartScale.get());
          const maxOffset = Math.max(
            0,
            ((Math.max(MIN_SCALE, nextScale) - 1) * stageSize) / 2,
          );
          const clampedX = Math.max(
            -maxOffset,
            Math.min(maxOffset, oneFingerStartTx.get() * scaleRatio),
          );
          const clampedY = Math.max(
            -maxOffset,
            Math.min(maxOffset, oneFingerStartTy.get() * scaleRatio),
          );
          scale.set(nextScale);
          translateX.set(clampedX);
          translateY.set(clampedY);
          return;
        }

        const currentScale = scale.get();
        if (currentScale <= 1.02) return;
        const maxOffset = ((currentScale - 1) * stageSize) / 2;
        translateX.set(
          Math.max(
            -maxOffset,
            Math.min(maxOffset, savedTranslateX.get() + e.translationX),
          ),
        );
        translateY.set(
          Math.max(
            -maxOffset,
            Math.min(maxOffset, savedTranslateY.get() + e.translationY),
          ),
        );
      })
      .onEnd(() => {
        if (isOneFingerZooming.get()) {
          const clampedScale = Math.min(
            MAX_SCALE,
            Math.max(MIN_SCALE, scale.get()),
          );
          if (clampedScale <= MIN_SCALE) {
            scale.set(withSpring(MIN_SCALE));
            savedScale.set(MIN_SCALE);
            translateX.set(withSpring(0));
            translateY.set(withSpring(0));
            savedTranslateX.set(0);
            savedTranslateY.set(0);
          } else {
            const scaleRatio =
              clampedScale / Math.max(0.001, oneFingerStartScale.get());
            const maxOffset = ((clampedScale - 1) * stageSize) / 2;
            const clampedX = Math.max(
              -maxOffset,
              Math.min(maxOffset, oneFingerStartTx.get() * scaleRatio),
            );
            const clampedY = Math.max(
              -maxOffset,
              Math.min(maxOffset, oneFingerStartTy.get() * scaleRatio),
            );
            scale.set(withSpring(clampedScale));
            savedScale.set(clampedScale);
            translateX.set(withSpring(clampedX));
            translateY.set(withSpring(clampedY));
            savedTranslateX.set(clampedX);
            savedTranslateY.set(clampedY);
          }
          isOneFingerZooming.set(false);
          lastTapTime.set(0);
        } else {
          savedTranslateX.set(translateX.get());
          savedTranslateY.set(translateY.get());
        }
      })
      .onFinalize(() => {
        isOneFingerZooming.set(false);
      });

    // 더블탭 후 드래그(One-Finger Zoom)와 더블탭 줌 토글이 충돌하지 않도록 단일 Tap 타이머로 판별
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
          if (scale.get() > 1.2) {
            scale.set(withTiming(MIN_SCALE, { duration: 200 }));
            savedScale.set(MIN_SCALE);
            translateX.set(withTiming(0, { duration: 200 }));
            translateY.set(withTiming(0, { duration: 200 }));
            savedTranslateX.set(0);
            savedTranslateY.set(0);
          } else {
            scale.set(withTiming(DOUBLE_TAP_SCALE, { duration: 220 }));
            savedScale.set(DOUBLE_TAP_SCALE);
          }
          lastTapTime.set(0);
        } else {
          lastTapTime.set(now);
          lastTapX.set(e.x);
          lastTapY.set(e.y);
        }
      });

    return Gesture.Simultaneous(pinchGesture, panGesture, tapGesture);
  }, [
    isOneFingerZooming,
    lastTapTime,
    lastTapX,
    lastTapY,
    oneFingerStartScale,
    oneFingerStartTx,
    oneFingerStartTy,
    scale,
    savedScale,
    translateX,
    translateY,
    savedTranslateX,
    savedTranslateY,
    stageSize,
  ]);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [
      { translateX: translateX.get() },
      { translateY: translateY.get() },
      { scale: scale.get() },
    ],
  }));

  return (
    <GestureDetector gesture={composedGesture}>
      <Animated.View
        style={[
          styles.imageStage,
          { width: stageSize, height: stageSize },
          animatedStyle,
        ]}
      >
        <Image
          source={{ uri }}
          style={styles.image}
          contentFit="contain"
          cachePolicy="memory"
          // 이미 최대 1536px로 정규화된 알약 이미지이므로 4배 확대 시 각인 선명도를 위해 다운스케일 예외 적용
          allowDownscaling={false}
        />
      </Animated.View>
    </GestureDetector>
  );
};

/**
 * 촬영/선택한 알약 이미지를 검색 전 전체화면에서 핀치 줌·드래그·더블탭으로 자세히 확인하는 모달
 */
const ImageDetailModal = () => {
  const insets = useSafeAreaInsets();
  const { width: windowWidth, height: windowHeight } = useWindowDimensions();

  const pillImages = usePillImageStore((state) => state.pillImages);
  const detailViewerSide = usePillImageStore((state) => state.detailViewerSide);
  const setDetailViewerSide = usePillImageStore(
    (state) => state.setDetailViewerSide,
  );

  const stageSize = Math.min(windowWidth - px(24), windowHeight * 0.65, 560);

  const handleClose = useCallback(() => {
    setDetailViewerSide(null);
  }, [setDetailViewerSide]);

  const handleSwitchSide = useCallback(
    (side: ImageSide) => {
      if (side !== detailViewerSide) {
        setDetailViewerSide(side);
      }
    },
    [detailViewerSide, setDetailViewerSide],
  );

  const activeUri =
    detailViewerSide === 'front'
      ? pillImages.front
      : detailViewerSide === 'back'
        ? pillImages.back
        : null;

  if (!detailViewerSide || !activeUri) {
    return null;
  }

  const hasBothImages = Boolean(pillImages.front && pillImages.back);

  return (
    <Modal
      visible={true}
      transparent={false}
      animationType="fade"
      statusBarTranslucent
      onRequestClose={handleClose}
    >
      <GestureHandlerRootView style={styles.root}>
        <View
          style={[
            styles.header,
            { paddingTop: Math.max(insets.top, px(12)) + px(8) },
          ]}
        >
          <View style={styles.headerSpacer} />
          <BaseText size={17} weight="bold" style={styles.headerTitle}>
            {detailViewerSide === 'front' ? '앞면' : '뒷면'}
          </BaseText>
          <TouchableOpacity
            activeOpacity={0.7}
            style={styles.closeButton}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel="닫기"
            onPress={handleClose}
          >
            <X size={fontPx(22)} color={COLOR['white']} strokeWidth={2.5} />
          </TouchableOpacity>
        </View>

        <View style={styles.viewerArea}>
          <ZoomableStage
            key={detailViewerSide}
            uri={activeUri}
            stageSize={stageSize}
          />
        </View>

        <View
          style={[
            styles.footer,
            { paddingBottom: Math.max(insets.bottom, px(20)) },
          ]}
        >
          {hasBothImages && (
            <View style={styles.switchChips}>
              <Pressable
                style={[
                  styles.switchChip,
                  detailViewerSide === 'front' && styles.switchChipActive,
                ]}
                onPress={() => handleSwitchSide('front')}
                accessibilityRole="button"
              >
                <BaseText
                  size={13}
                  weight="bold"
                  style={[
                    styles.switchChipText,
                    detailViewerSide === 'front' && styles.switchChipTextActive,
                  ]}
                >
                  앞면
                </BaseText>
              </Pressable>
              <Pressable
                style={[
                  styles.switchChip,
                  detailViewerSide === 'back' && styles.switchChipActive,
                ]}
                onPress={() => handleSwitchSide('back')}
                accessibilityRole="button"
              >
                <BaseText
                  size={13}
                  weight="bold"
                  style={[
                    styles.switchChipText,
                    detailViewerSide === 'back' && styles.switchChipTextActive,
                  ]}
                >
                  뒷면
                </BaseText>
              </Pressable>
            </View>
          )}
          <BaseText size={12} weight="medium" style={styles.hintText}>
            두 번 탭하거나 손가락으로 확대해 각인을 확인해 보세요
          </BaseText>
        </View>
      </GestureHandlerRootView>
    </Modal>
  );
};

export default ImageDetailModal;

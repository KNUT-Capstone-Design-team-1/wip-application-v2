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
import { styles } from '../../styles/organisms/ImageDetailModal';

const MIN_SCALE = 1;
const MAX_SCALE = 4;
const DOUBLE_TAP_SCALE = 2.5;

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

  const composedGesture = useMemo(() => {
    const pinchGesture = Gesture.Pinch()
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
      .onStart(() => {
        savedTranslateX.set(translateX.get());
        savedTranslateY.set(translateY.get());
      })
      .onUpdate((e) => {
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
        savedTranslateX.set(translateX.get());
        savedTranslateY.set(translateY.get());
      });

    const doubleTapGesture = Gesture.Tap()
      .numberOfTaps(2)
      .onEnd(() => {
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
      });

    return Gesture.Simultaneous(pinchGesture, panGesture, doubleTapGesture);
  }, [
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

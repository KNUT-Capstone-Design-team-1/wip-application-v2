import React from 'react';
import { Pressable, View } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ChevronRight } from 'lucide-react-native';
import { BaseText } from '@components/common/BaseText';
import { COLOR } from '@constants/color';
import { fontPx, px } from '@utils/responsive';
import { usePillImageStore } from '../../store/pill_image_store';
import { styles } from '../../styles/organisms/CameraScreen';

interface CameraCaptureBarProps {
  onCapture: () => void;
  onClose: () => void;
  isProcessing: boolean;
}

/**
 * 카메라 하단 셔터 및 완료 버튼 바
 * - 셔터 스프링 피드백
 * - 1장 이상 촬영 시 숫자 없는 '완료 ›' 활성화
 */
export const CameraCaptureBar = ({
  onCapture,
  onClose,
  isProcessing,
}: CameraCaptureBarProps) => {
  const insets = useSafeAreaInsets();
  const pillImages = usePillImageStore((state) => state.pillImages);
  const shutterScale = useSharedValue(1);

  const hasAnyImage = Boolean(pillImages.front || pillImages.back);
  const isDoneDisabled = !hasAnyImage || isProcessing;

  const shutterAnimatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: shutterScale.get() }],
  }));

  return (
    <View
      style={[
        styles.bottomOverlay,
        { paddingBottom: Math.max(insets.bottom, px(24)) },
      ]}
    >
      <View style={styles.bottomSideSpacer} />

      <Animated.View style={shutterAnimatedStyle}>
        <Pressable
          style={[styles.captureButton, isProcessing && { opacity: 0.5 }]}
          onPressIn={() => {
            shutterScale.set(withSpring(0.9));
          }}
          onPressOut={() => {
            shutterScale.set(withSpring(1));
          }}
          onPress={onCapture}
          disabled={isProcessing}
          accessibilityRole="button"
          accessibilityLabel="사진 촬영"
        >
          <View style={styles.captureButtonInner} />
        </Pressable>
      </Animated.View>

      <View style={styles.bottomDoneWrapper}>
        <Pressable
          style={({ pressed }) => [
            styles.bottomCompleteButton,
            isDoneDisabled && styles.bottomCompleteButtonDisabled,
            pressed && !isDoneDisabled && { opacity: 0.8 },
          ]}
          onPress={onClose}
          disabled={isDoneDisabled}
          accessibilityRole="button"
          accessibilityLabel="촬영 완료"
          accessibilityState={{ disabled: isDoneDisabled }}
        >
          <BaseText
            size={14}
            weight="bold"
            style={[
              styles.bottomCompleteButtonText,
              isDoneDisabled && styles.bottomCompleteButtonTextDisabled,
            ]}
          >
            완료
          </BaseText>
          <ChevronRight
            size={fontPx(16)}
            color={
              isDoneDisabled ? 'rgba(255, 255, 255, 0.42)' : COLOR['white']
            }
            strokeWidth={2.5}
          />
        </Pressable>
      </View>
    </View>
  );
};

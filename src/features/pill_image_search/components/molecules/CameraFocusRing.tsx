import React, { useEffect } from 'react';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import { px } from '@utils/responsive';
import type { FocusPoint } from '../../hooks/useCameraControls';
import { styles } from '../../styles/organisms/CameraScreen';

interface CameraFocusRingProps {
  point: FocusPoint | null;
  focusKey: number;
}

const RING_SIZE = px(64);

/**
 * 탭 투 포커스 좌표에 표시되는 노란 원형 포커스 링 애니메이션
 */
export const CameraFocusRing = ({ point, focusKey }: CameraFocusRingProps) => {
  const ringScale = useSharedValue(1);
  const ringOpacity = useSharedValue(0);

  useEffect(() => {
    if (!point || focusKey === 0) return;

    ringScale.set(1.45);
    ringOpacity.set(0.95);

    ringScale.set(
      withSequence(
        withTiming(0.92, { duration: 180 }),
        withTiming(1.0, { duration: 120 }),
      ),
    );
    ringOpacity.set(
      withSequence(
        withTiming(1, { duration: 120 }),
        withDelay(450, withTiming(0, { duration: 220 })),
      ),
    );
  }, [focusKey, point, ringOpacity, ringScale]);

  const animatedStyle = useAnimatedStyle(() => ({
    opacity: ringOpacity.get(),
    transform: [{ scale: ringScale.get() }],
  }));

  if (!point || focusKey === 0) return null;

  return (
    <Animated.View
      pointerEvents="none"
      style={[
        styles.focusRing,
        {
          width: RING_SIZE,
          height: RING_SIZE,
          borderRadius: RING_SIZE / 2,
          left: point.x - RING_SIZE / 2,
          top: point.y - RING_SIZE / 2,
        },
        animatedStyle,
      ]}
    />
  );
};

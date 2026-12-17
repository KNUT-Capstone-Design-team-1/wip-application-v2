import React, { memo, useEffect } from 'react';
import { View } from 'react-native';
import Animated, {
  cancelAnimation,
  useSharedValue,
  useAnimatedStyle,
  withRepeat,
  withTiming,
  withSequence,
} from 'react-native-reanimated';
import { styles } from '@features/ads/styles/components/NativeAdSkeleton';

interface NativeAdSkeletonProps {
  height?: number;
}

const NativeAdSkeletonComponent = ({ height = 100 }: NativeAdSkeletonProps) => {
  const opacity = useSharedValue(0.5);

  useEffect(() => {
    opacity.set(
      withRepeat(
        withSequence(
          withTiming(1, { duration: 800 }),
          withTiming(0.5, { duration: 800 }),
        ),
        -1,
        true,
      ),
    );

    // 언마운트 시 무한 애니메이션을 명시적으로 취소해 백그라운드 UI 스레드 점유를 막는다.
    return () => {
      cancelAnimation(opacity);
    };
  }, [opacity]);

  const animatedStyle = useAnimatedStyle(() => ({
    opacity: opacity.get(),
  }));

  return (
    <Animated.View
      style={[styles.skeletonContainer, { height }, animatedStyle]}
    >
      <View style={styles.imagePlaceholder} />
      <View style={styles.textContainer}>
        <View style={styles.textPlaceholder} />
        <View style={[styles.textPlaceholder, styles.textSmall]} />
      </View>
    </Animated.View>
  );
};

export const NativeAdSkeleton = memo(NativeAdSkeletonComponent);
NativeAdSkeleton.displayName = 'NativeAdSkeleton';

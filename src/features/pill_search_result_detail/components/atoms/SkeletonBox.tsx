import { memo } from 'react';
import { Animated } from 'react-native';
import { getSkeletonBoxStyle } from '../../styles/atoms/SkeletonBox';
import type { SkeletonBoxProps } from '../../types/pill_detail_component_type';

const SkeletonBox = ({
  width,
  height,
  borderRadius,
  style,
  opacity,
}: SkeletonBoxProps) => {
  return (
    <Animated.View
      style={[
        getSkeletonBoxStyle({ width, height, borderRadius, opacity }),
        style,
      ]}
    />
  );
};

export default memo(SkeletonBox);

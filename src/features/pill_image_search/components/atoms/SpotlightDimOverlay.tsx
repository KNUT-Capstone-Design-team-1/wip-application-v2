import React, { useMemo } from 'react';
import { PixelRatio, StyleSheet, View } from 'react-native';

interface SpotlightDimOverlayProps {
  cutoutX: number;
  cutoutY: number;
  cutoutSize: number;
  opacity?: number;
}

/**
 * 중앙 정사각형 크롭 가이드 바깥 영역만 반투명하게 덮는 4방향 View 오버레이.
 * 풀스크린 SVG Mask의 오프스크린 알파 버퍼 합성 비용을 제거합니다.
 */
export const SpotlightDimOverlay = React.memo(
  ({
    cutoutX,
    cutoutY,
    cutoutSize,
    opacity = 0.38,
  }: SpotlightDimOverlayProps) => {
    const { top, left, size, backgroundColor } = useMemo(() => {
      // 물리 픽셀 경계에 정렬해 Android/iOS에서 패널 사이 1px 이음새나 중첩선을 방지
      const alignedTop = PixelRatio.roundToNearestPixel(Math.max(0, cutoutY));
      const alignedLeft = PixelRatio.roundToNearestPixel(Math.max(0, cutoutX));
      const alignedSize = PixelRatio.roundToNearestPixel(
        Math.max(0, cutoutSize),
      );
      return {
        top: alignedTop,
        left: alignedLeft,
        size: alignedSize,
        backgroundColor: `rgba(0, 0, 0, ${opacity})`,
      };
    }, [cutoutSize, cutoutX, cutoutY, opacity]);

    if (size <= 0) {
      return null;
    }

    return (
      <View style={StyleSheet.absoluteFill} pointerEvents="none">
        <View
          style={[
            styles.panel,
            { backgroundColor, top: 0, left: 0, right: 0, height: top },
          ]}
        />
        <View
          style={[
            styles.panel,
            { backgroundColor, top: top + size, left: 0, right: 0, bottom: 0 },
          ]}
        />
        <View
          style={[
            styles.panel,
            { backgroundColor, top, left: 0, width: left, height: size },
          ]}
        />
        <View
          style={[
            styles.panel,
            { backgroundColor, top, left: left + size, right: 0, height: size },
          ]}
        />
      </View>
    );
  },
);

SpotlightDimOverlay.displayName = 'SpotlightDimOverlay';

const styles = StyleSheet.create({
  panel: {
    position: 'absolute',
  },
});

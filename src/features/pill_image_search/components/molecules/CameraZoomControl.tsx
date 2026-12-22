import React from 'react';
import { Pressable, View } from 'react-native';
import { BaseText } from '@components/common/BaseText';
import { styles } from '../../styles/organisms/CameraScreen';

interface CameraZoomControlProps {
  presets: number[];
  displayZoom: number;
  onSelectPreset: (zoom: number) => void;
}

/**
 * 뷰파인더 하단 줌 배율 프리셋 바 및 현재 배율 인디케이터
 */
export const CameraZoomControl = ({
  presets,
  displayZoom,
  onSelectPreset,
}: CameraZoomControlProps) => {
  if (presets.length === 0) return null;

  const isCustomPinchZoom = presets.every(
    (preset) => Math.abs(displayZoom - preset) >= 0.08,
  );

  return (
    <View style={styles.zoomBarWrapper} pointerEvents="box-none">
      <View style={styles.zoomBar}>
        {presets.map((preset) => {
          const isActive = Math.abs(displayZoom - preset) < 0.08;
          return (
            <Pressable
              key={preset}
              style={[styles.zoomPill, isActive && styles.zoomPillActive]}
              onPress={() => onSelectPreset(preset)}
              hitSlop={4}
              accessibilityRole="button"
              accessibilityLabel={`${preset}배 줌`}
            >
              <BaseText
                size={11}
                weight="bold"
                style={[
                  styles.zoomPillText,
                  isActive && styles.zoomPillTextActive,
                ]}
              >
                {preset}x
              </BaseText>
            </Pressable>
          );
        })}

        {isCustomPinchZoom && (
          <View style={[styles.zoomPill, styles.zoomPillActive]}>
            <BaseText
              size={11}
              weight="bold"
              style={[styles.zoomPillText, styles.zoomPillTextActive]}
            >
              {displayZoom.toFixed(1)}x
            </BaseText>
          </View>
        )}
      </View>
    </View>
  );
};

import React from 'react';
import { StyleSheet, View } from 'react-native';
import { TriangleAlert } from 'lucide-react-native';
import { BaseText } from '@components/common/BaseText';
import { COLOR } from '@constants/color';
import { fontPx, px } from '@utils/responsive';

interface GuideWarningChipProps {
  message: string;
  top?: number;
  bottom?: number;
  testID?: string;
}

/**
 * 카메라·크롭 가이드라인 하단에 띄우는 반투명 경고 Chip.
 * position: absolute + pointerEvents="none"으로 레이아웃 시프트와 제스처 간섭을 방지합니다.
 */
export const GuideWarningChip = React.memo(
  ({ message, top, bottom, testID }: GuideWarningChipProps) => {
    const positionStyle =
      top !== undefined ? { top } : { bottom: bottom ?? px(12) };

    return (
      <View
        pointerEvents="none"
        style={[styles.wrapper, positionStyle]}
        testID={testID}
      >
        <View style={styles.chip}>
          <TriangleAlert
            size={fontPx(13)}
            color={COLOR['guide']}
            strokeWidth={2.4}
          />
          <BaseText
            size={12}
            weight="medium"
            style={styles.text}
            numberOfLines={2}
            maxFontSizeMultiplier={1.15}
          >
            {message}
          </BaseText>
        </View>
      </View>
    );
  },
);

GuideWarningChip.displayName = 'GuideWarningChip';

const styles = StyleSheet.create({
  wrapper: {
    position: 'absolute',
    left: px(16),
    right: px(16),
    alignItems: 'center',
    zIndex: 6,
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: px(6),
    maxWidth: '100%',
    paddingHorizontal: px(12),
    paddingVertical: px(6),
    borderRadius: px(16),
    backgroundColor: 'rgba(17, 17, 17, 0.82)',
    borderWidth: 1,
    borderColor: 'rgba(250, 204, 21, 0.48)',
  },
  text: {
    color: COLOR['guide'],
    flexShrink: 1,
  },
});

import React from 'react';
import {
  View,
  Text,
  Pressable,
  ScrollView,
  useWindowDimensions,
} from 'react-native';
import { Info } from 'lucide-react-native';
import { Image } from '@components/common/CustomImage';
import { styles } from '@features/guide/styles/molecules/GuideTooltip';
import type { GuideStep, GuideLabels } from '@features/guide/types/guide_type';
import type { ResolvedTheme } from '@features/guide/constants/guide_defaults';
import { fontPx, px } from '@utils/responsive';

export interface GuideTooltipProps {
  step: GuideStep;
  /** 0-based */
  index: number;
  total: number;
  theme: ResolvedTheme;
  labels: Required<GuideLabels>;
  onPrev: () => void;
  /** 마지막 스텝에선 'done' 라벨로 바뀌지만 콜백은 동일 — 호출 측(GuideOverlay)에서 stop 처리 */
  onNext: () => void;
  onSkip: () => void;
}

/**
 * 버튼형 말풍선 — "이전 / 다음·완료 + 건너뛰기" + 스텝 인디케이터(`1/N`).
 * standalone 스텝에서는 보조 소제목 및 안내 이미지를 함께 표시한다.
 */
export const GuideTooltip: React.FC<GuideTooltipProps> = ({
  step,
  index,
  total,
  theme,
  labels,
  onPrev,
  onNext,
  onSkip,
}) => {
  const { height: windowHeight } = useWindowDimensions();
  const isFirst = index === 0;
  const isLast = index >= total - 1;
  const imageHeight = Math.min(px(150), windowHeight * 0.22);

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={[styles.indicator, { color: theme.button.primaryColor }]}>
          {index + 1} / {total}
        </Text>
        <Pressable onPress={onSkip} hitSlop={8}>
          <Text style={[styles.skip, { color: theme.button.skipColor }]}>
            {labels.skip}
          </Text>
        </Pressable>
      </View>

      <ScrollView
        style={styles.bodyScroll}
        showsVerticalScrollIndicator={false}
        bounces={false}
      >
        {!!step.title && (
          <Text style={[styles.title, { color: theme.tooltip.titleColor }]}>
            {step.title}
          </Text>
        )}
        {!!step.subtitle && (
          <View style={styles.subtitleRow}>
            <Info
              size={fontPx(18)}
              color={theme.tooltip.backgroundColor}
              fill={theme.tooltip.titleColor}
            />
            <Text
              style={[styles.subtitle, { color: theme.tooltip.titleColor }]}
            >
              {step.subtitle}
            </Text>
          </View>
        )}
        <Text
          style={[
            styles.description,
            { color: theme.tooltip.descriptionColor },
            !!step.image && styles.descriptionWithImage,
          ]}
        >
          {step.description}
        </Text>
        {!!step.image && (
          <View style={styles.imageWrapper}>
            <Image
              source={step.image}
              style={[styles.guideImage, { height: imageHeight }]}
              contentFit="contain"
            />
          </View>
        )}
      </ScrollView>

      <View style={styles.actions}>
        {!isFirst && (
          <Pressable style={styles.prevButton} onPress={onPrev} hitSlop={6}>
            <Text style={[styles.prevText, { color: theme.button.skipColor }]}>
              {labels.prev}
            </Text>
          </Pressable>
        )}
        <Pressable
          style={[
            styles.nextButton,
            { backgroundColor: theme.button.primaryColor },
          ]}
          onPress={onNext}
        >
          <Text style={[styles.nextText, { color: theme.button.textColor }]}>
            {isLast ? labels.done : labels.next}
          </Text>
        </Pressable>
      </View>
    </View>
  );
};

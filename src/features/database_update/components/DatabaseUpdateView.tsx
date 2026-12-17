import React, { useEffect } from 'react';
import { Image } from '@components/common/CustomImage';
import { View } from 'react-native';
import Animated, {
  Easing,
  FadeIn,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import Character from '@assets/images/character.png';
import {
  PROGRESS_BAR_WIDTH,
  styles,
} from '../styles/DatabaseUpdateView.styles';
import { IUpdateProgress } from '../types';
import { BaseText } from '@components/common/BaseText';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { px } from '@utils/responsive';

const ANI_DURATION = 500;
const PROGRESS_ANI_DURATION = 150;
const INITIAL_SLIDE_OFFSET = px(48);

const clampProgress = (value: number): number => {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(1, value));
};

// 데이터베이스 업데이트 진행 화면
const DatabaseUpdateView: React.FC<IUpdateProgress> = ({
  status,
  progress,
  isUpdating = false,
}) => {
  const insets = useSafeAreaInsets();
  const clampedProgress = clampProgress(progress);

  // 매 프레임 flex 레이아웃 재계산(Yoga 스래싱)을 피하고 GPU transform(translateY)만 애니메이션한다.
  const slideOffset = useSharedValue(isUpdating ? INITIAL_SLIDE_OFFSET : 0);
  const progressValue = useSharedValue(clampedProgress);

  useEffect(() => {
    if (isUpdating) {
      slideOffset.value = INITIAL_SLIDE_OFFSET;
      slideOffset.value = withTiming(0, {
        duration: ANI_DURATION,
        easing: Easing.out(Easing.cubic),
      });
    } else {
      slideOffset.value = 0;
    }
  }, [isUpdating, slideOffset]);

  useEffect(() => {
    progressValue.value = withTiming(clampedProgress, {
      duration: PROGRESS_ANI_DURATION,
      easing: Easing.out(Easing.quad),
    });
  }, [clampedProgress, progressValue]);

  const panelAnimatedStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: slideOffset.value }],
  }));

  // width% 대신 좌측 기준 scaleX 변환으로 매 진행률 갱신 시 Yoga 레이아웃 재계산을 제거한다.
  const progressBarAnimatedStyle = useAnimatedStyle(() => {
    const scale = progressValue.value;
    return {
      transform: [
        { translateX: -((1 - scale) * PROGRESS_BAR_WIDTH) / 2 },
        { scaleX: scale },
      ],
    };
  });

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      {/* 로고 영역 */}
      <View style={styles.topContainer}>
        <View style={styles.logoContainer}>
          <Image
            source={Character}
            style={styles.logoImage}
            contentFit={'contain'}
          />
        </View>
        <View style={styles.topTitleWrapper}>
          <BaseText
            fontFamily="Jalnan2"
            weight="regular"
            size={21}
            style={styles.topTitle}
          >
            약 이름이 궁금할 땐
          </BaseText>
        </View>
      </View>
      <Animated.View
        style={[
          styles.downContainer,
          { flex: isUpdating ? 1.7 : 1 },
          panelAnimatedStyle,
        ]}
      >
        <BaseText
          fontFamily="Jalnan2"
          weight="regular"
          size={48}
          style={styles.downTitle}
        >
          이게뭐약?
        </BaseText>
        {isUpdating && (
          <>
            {/* 안내 문구 */}
            <Animated.View
              entering={FadeIn.duration(ANI_DURATION)}
              style={styles.noticeContainer}
            >
              <BaseText weight={'medium'} size={15} style={styles.noticeText}>
                {`데이터를 안전하게 업데이트하고 있습니다.\n\n홈 화면으로 이동해도 다운로드는 계속 진행됩니다.\n진행이 멈춘 경우 앱을 다시 실행한 상태로 잠시 기다려 주세요.`}
              </BaseText>
            </Animated.View>

            {/* 로딩 정보 */}
            <Animated.View
              entering={FadeIn.duration(ANI_DURATION).delay(100)}
              style={styles.infoContainer}
            >
              <BaseText weight={'bold'} size={18} style={styles.statusText}>
                {status}
              </BaseText>

              {/* 프로그레스 바 */}
              <View style={styles.progressBarContainer}>
                <Animated.View
                  style={[styles.progressBar, progressBarAnimatedStyle]}
                />
              </View>

              {/* 퍼센트 정보 */}
              <View style={styles.detailsContainer}>
                <BaseText weight={'bold'} size={16} style={styles.percentText}>
                  {(clampedProgress * 100).toFixed(1)}%
                </BaseText>
              </View>
            </Animated.View>
          </>
        )}
      </Animated.View>
    </View>
  );
};

export default DatabaseUpdateView;

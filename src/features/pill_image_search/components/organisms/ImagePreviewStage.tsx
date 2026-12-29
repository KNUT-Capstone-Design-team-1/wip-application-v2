import React, {
  useCallback,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  type LayoutChangeEvent,
  PanResponder,
  Pressable,
  TouchableOpacity,
  useWindowDimensions,
  View,
} from 'react-native';
import Animated, {
  Easing,
  LinearTransition,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { Plus, X, ZoomIn } from 'lucide-react-native';
import { Image } from '@components/common/CustomImage';
import { BaseText } from '@components/common/BaseText';
import { GuideTarget } from '@features/guide';
import { COLOR, COLOR_TEXT } from '@constants/color';
import { fontPx, px } from '@utils/responsive';
import {
  usePillImageStore,
  type ImageSide,
} from '../../store/pill_image_store';
import { useImageSourceBottomSheetStore } from '../../store/image_source_bottom_sheet_store';
import { pillImageStoreActions } from '../../hooks/usePillImageActions';
import { computePreviewSize } from '../../utils/previewLayoutUtils';
import { styles } from '../../styles/organisms/ImagePreviewStage';

const DOCK_AREA_HEIGHT = px(76);
const SWIPE_THRESHOLD = 28;
// 기존 220ms 대비 진입 애니메이션 속도를 50% 낮춤 (duration 2배)
const PREVIEW_ENTER_DURATION_MS = 440;
const PREVIEW_ENTER_INITIAL_SCALE = 0.9;
const SLIDE_TRANSITION_DURATION_MS = 280;
const SLIDE_OFFSET_RATIO = 0.24;
// 진입 카드가 빠르게 불투명(1.0)에 도달하고, 퇴장 카드는 충분히 덮인 뒤 사라져 흰 배경 번쩍임을 방지
const ENTER_FADE_SPEED = 2.4;
const EXIT_FADE_START = 0.25;
const EXIT_FADE_RANGE = 0.45;
const EXIT_SLIDE_RATIO = 0.35;
const TRANSITION_EASING = Easing.out(Easing.cubic);

/**
 * C안 메인 프리뷰 스테이지
 * - 상단 초대형 정사각 프리뷰 + 0/1/2장 상태 전환 애니메이션
 * - 카드 본체 탭 → 통합 BottomSheet, 돋보기 버튼 탭 → 전체화면 확대 뷰어
 * - 하단 앞면 / 뒷면(선택) 썸네일 독 전환
 */
const ImagePreviewStage = () => {
  const { width: windowWidth, height: windowHeight } = useWindowDimensions();
  const pillImages = usePillImageStore((state) => state.pillImages);
  const activeSide = usePillImageStore((state) => state.activeSide);
  const setActiveSide = usePillImageStore((state) => state.setActiveSide);
  const setDetailViewerSide = usePillImageStore(
    (state) => state.setDetailViewerSide,
  );
  const openSheet = useImageSourceBottomSheetStore((state) => state.openSheet);

  const [stageSize, setStageSize] = useState<{
    width: number;
    height: number;
  } | null>(null);

  const handleStageLayout = useCallback((e: LayoutChangeEvent) => {
    const { width, height } = e.nativeEvent.layout;
    setStageSize((prev) =>
      prev && prev.width === width && prev.height === height
        ? prev
        : { width, height },
    );
  }, []);

  const previewSize = useMemo(() => {
    const fallbackWidth = Math.min(windowWidth - px(40), 600);
    const fallbackHeight = Math.max(px(260), windowHeight * 0.44);
    return computePreviewSize({
      availableWidth: stageSize?.width ?? fallbackWidth,
      availableHeight: stageSize?.height ?? fallbackHeight,
      dockAreaHeight: DOCK_AREA_HEIGHT,
      minSize: px(160),
      maxSize: px(300),
    });
  }, [stageSize, windowWidth, windowHeight]);

  const hasBothImages = Boolean(pillImages.front && pillImages.back);
  const hasAnyImage = Boolean(pillImages.front || pillImages.back);
  const activeUri = activeSide === 'front' ? pillImages.front : pillImages.back;
  const targetProgress = activeSide === 'back' ? 1 : 0;
  const slideOffset = previewSize * SLIDE_OFFSET_RATIO;

  const [isSliding, setIsSliding] = useState(false);

  const cardOpacity = useSharedValue(activeUri ? 0 : 1);
  const cardScale = useSharedValue(activeUri ? PREVIEW_ENTER_INITIAL_SCALE : 1);
  const slideProgress = useSharedValue(targetProgress);
  const activeSideSV = useSharedValue(targetProgress);
  const slideOffsetSV = useSharedValue(slideOffset);

  const handleSlideEnd = useCallback(() => {
    setIsSliding(false);
  }, []);

  const prevEnterRef = useRef<{
    activeSide: ImageSide;
    activeUri: string | null;
    initialized: boolean;
  }>({
    activeSide,
    activeUri,
    initialized: false,
  });

  const prevSlideRef = useRef<{
    activeSide: ImageSide;
    activeUri: string | null;
    initialized: boolean;
  }>({
    activeSide,
    activeUri,
    initialized: false,
  });

  useLayoutEffect(() => {
    slideOffsetSV.set(slideOffset);
  }, [slideOffset, slideOffsetSV]);

  useLayoutEffect(() => {
    const prev = prevEnterRef.current;
    prevEnterRef.current = {
      activeSide,
      activeUri,
      initialized: true,
    };

    if (!activeUri) {
      cardOpacity.set(1);
      cardScale.set(1);
      return;
    }

    // 앞·뒷면 전환 및 앞면 삭제 후 승격 시에는 진입 스케일/페이드를 재실행하지 않음
    const isSideSwitch = prev.initialized && activeSide !== prev.activeSide;
    if (isSideSwitch) {
      cardOpacity.set(1);
      cardScale.set(1);
      return;
    }

    const shouldPlayEnter =
      !prev.initialized || !prev.activeUri || prev.activeUri !== activeUri;

    if (shouldPlayEnter) {
      cardOpacity.set(0);
      cardScale.set(PREVIEW_ENTER_INITIAL_SCALE);
      cardOpacity.set(
        withTiming(1, {
          duration: PREVIEW_ENTER_DURATION_MS,
          easing: TRANSITION_EASING,
        }),
      );
      cardScale.set(
        withTiming(1, {
          duration: PREVIEW_ENTER_DURATION_MS,
          easing: TRANSITION_EASING,
        }),
      );
    }
  }, [activeSide, activeUri, cardOpacity, cardScale]);

  useLayoutEffect(() => {
    const prev = prevSlideRef.current;
    prevSlideRef.current = {
      activeSide,
      activeUri,
      initialized: true,
    };

    const isSamePromotedImage =
      prev.initialized &&
      Boolean(activeUri) &&
      prev.activeUri === activeUri &&
      prev.activeSide !== activeSide;

    const shouldSlide =
      prev.initialized &&
      activeSide !== prev.activeSide &&
      !isSamePromotedImage;

    activeSideSV.set(targetProgress);

    if (shouldSlide) {
      setIsSliding(true);
      slideProgress.set(
        withTiming(
          targetProgress,
          {
            duration: SLIDE_TRANSITION_DURATION_MS,
            easing: TRANSITION_EASING,
          },
          (finished) => {
            'worklet';
            if (finished) {
              scheduleOnRN(handleSlideEnd);
            }
          },
        ),
      );
    } else {
      setIsSliding(false);
      slideProgress.set(targetProgress);
    }
  }, [
    activeSide,
    activeSideSV,
    activeUri,
    handleSlideEnd,
    slideProgress,
    targetProgress,
  ]);

  const cardAnimatedStyle = useAnimatedStyle(() => ({
    opacity: cardOpacity.get(),
    transform: [{ scale: cardScale.get() }],
  }));

  const frontCardAnimatedStyle = useAnimatedStyle(() => {
    const p = slideProgress.get();
    const offset = slideOffsetSV.get();

    if (activeSideSV.get() === 0) {
      const enterP = 1 - p;
      return {
        opacity: Math.min(1, enterP * ENTER_FADE_SPEED),
        transform: [{ translateX: -offset * (1 - enterP) }],
      };
    }

    const opacity = Math.max(
      0,
      Math.min(1, 1 - (p - EXIT_FADE_START) / EXIT_FADE_RANGE),
    );
    return {
      opacity,
      transform: [
        { translateX: opacity > 0 ? -offset * EXIT_SLIDE_RATIO * p : 0 },
      ],
    };
  });

  const backCardAnimatedStyle = useAnimatedStyle(() => {
    const p = slideProgress.get();
    const offset = slideOffsetSV.get();

    if (activeSideSV.get() === 1) {
      return {
        opacity: Math.min(1, p * ENTER_FADE_SPEED),
        transform: [{ translateX: offset * (1 - p) }],
      };
    }

    const enterP = 1 - p;
    const opacity = Math.max(
      0,
      Math.min(1, 1 - (enterP - EXIT_FADE_START) / EXIT_FADE_RANGE),
    );
    return {
      opacity,
      transform: [
        { translateX: opacity > 0 ? offset * EXIT_SLIDE_RATIO * enterP : 0 },
      ],
    };
  });

  const swipeResponder = useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponder: (_, gestureState) =>
          hasAnyImage &&
          Math.abs(gestureState.dx) > 16 &&
          Math.abs(gestureState.dx) > Math.abs(gestureState.dy) * 1.5,
        // 가로 스와이프가 시작된 뒤 상위 세로 ScrollView가 터치를 가로채지 않도록 유지
        onPanResponderTerminationRequest: () => false,
        onPanResponderRelease: (_, gestureState) => {
          if (!hasAnyImage) return;
          if (gestureState.dx <= -SWIPE_THRESHOLD && activeSide === 'front') {
            setActiveSide('back');
          } else if (
            gestureState.dx >= SWIPE_THRESHOLD &&
            activeSide === 'back'
          ) {
            setActiveSide('front');
          }
        },
      }),
    [activeSide, hasAnyImage, setActiveSide],
  );

  const renderDockCard = (side: ImageSide) => {
    const uri = side === 'front' ? pillImages.front : pillImages.back;
    const isActive = activeSide === side;
    const label =
      side === 'front' ? '앞면' : hasBothImages ? '뒷면' : '뒷면(선택)';

    return (
      <Animated.View
        key={side}
        layout={LinearTransition.springify()}
        style={styles.dockItemWrapper}
      >
        <Pressable
          style={[
            styles.dockCard,
            !uri && styles.dockCardDashed,
            isActive && styles.dockCardActive,
          ]}
          onPress={() => setActiveSide(side)}
          accessibilityRole="button"
          accessibilityLabel={label}
        >
          <View style={styles.dockThumb}>
            {uri ? (
              <Image
                source={{ uri }}
                style={styles.dockThumbImage}
                contentFit="cover"
                cachePolicy="memory"
              />
            ) : (
              <Plus
                size={fontPx(16)}
                color={
                  side === 'front' ? COLOR['secondary'] : COLOR_TEXT['disabled']
                }
                strokeWidth={2.5}
              />
            )}
          </View>
          <BaseText
            size={13}
            weight={isActive ? 'bold' : 'semiBold'}
            numberOfLines={1}
            adjustsFontSizeToFit
            style={[
              styles.dockLabel,
              !uri && side === 'back' && styles.dockLabelMuted,
            ]}
          >
            {label}
          </BaseText>
        </Pressable>
      </Animated.View>
    );
  };

  const renderPreviewCard = (side: ImageSide) => {
    const uri = side === 'front' ? pillImages.front : pillImages.back;
    const isActive = activeSide === side;
    const showElevation = isActive && !isSliding;
    const animatedStyle =
      side === 'front' ? frontCardAnimatedStyle : backCardAnimatedStyle;

    return (
      <Animated.View
        style={[styles.cardLayer, { zIndex: isActive ? 2 : 1 }, animatedStyle]}
        needsOffscreenAlphaCompositing
        pointerEvents={isActive ? 'auto' : 'none'}
        accessibilityElementsHidden={!isActive}
        importantForAccessibility={isActive ? 'auto' : 'no-hide-descendants'}
      >
        {uri ? (
          <View style={styles.filledCard}>
            <View style={styles.filledClip}>
              <Pressable
                style={styles.imagePressArea}
                onPress={() => openSheet(side)}
                accessibilityRole="button"
                accessibilityLabel={
                  side === 'front'
                    ? '앞면 사진 변경 또는 추가'
                    : '뒷면 사진 변경 또는 추가'
                }
              >
                <Image
                  source={{ uri }}
                  style={styles.previewImage}
                  contentFit="cover"
                  cachePolicy="memory"
                />
              </Pressable>

              <View style={styles.sideBadge} pointerEvents="none">
                <BaseText size={11} weight="bold" style={styles.sideBadgeText}>
                  {side === 'front' ? '앞면' : '뒷면'}
                </BaseText>
              </View>

              <TouchableOpacity
                activeOpacity={0.75}
                style={styles.removeButton}
                hitSlop={8}
                accessibilityRole="button"
                accessibilityLabel="이미지 삭제"
                onPress={() => pillImageStoreActions.handleImageRemove(side)}
              >
                <X size={fontPx(16)} color={COLOR['white']} strokeWidth={2.8} />
              </TouchableOpacity>

              <TouchableOpacity
                activeOpacity={0.8}
                style={[
                  styles.zoomButton,
                  showElevation && styles.zoomButtonElevated,
                ]}
                hitSlop={8}
                accessibilityRole="button"
                accessibilityLabel="이미지 확대 보기"
                onPress={() => setDetailViewerSide(side)}
              >
                <ZoomIn
                  size={fontPx(18)}
                  color={COLOR_TEXT['title']}
                  strokeWidth={2.4}
                />
              </TouchableOpacity>
            </View>
          </View>
        ) : (
          <Pressable
            style={styles.emptyCard}
            onPress={() => openSheet(side)}
            accessibilityRole="button"
            accessibilityLabel={
              side === 'front' ? '앞면 사진 추가' : '뒷면 사진 추가'
            }
          >
            <View style={styles.emptyPlusCircle}>
              <Plus
                size={fontPx(26)}
                color={COLOR['secondary']}
                strokeWidth={2.5}
              />
            </View>
            <BaseText size={15} weight="bold" style={styles.emptyTitle}>
              {side === 'front'
                ? '알약 사진을 등록해 주세요'
                : '뒷면 사진을 등록해 주세요'}
            </BaseText>
            <BaseText size={12} weight="medium" style={styles.emptyDesc}>
              {side === 'front'
                ? '1장만으로도 검색할 수 있어요'
                : '뒷면을 추가하면 더 정확하게 찾아요 (선택)'}
            </BaseText>
          </Pressable>
        )}
      </Animated.View>
    );
  };

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <BaseText size={18} weight="bold" style={styles.title}>
          알약 사진
        </BaseText>
      </View>

      <View style={styles.stageArea} onLayout={handleStageLayout}>
        <Animated.View
          testID="preview-stage-frame"
          style={[
            styles.previewFrame,
            { width: previewSize, height: previewSize },
            cardAnimatedStyle,
          ]}
          {...(hasAnyImage ? swipeResponder.panHandlers : {})}
        >
          {renderPreviewCard('front')}
          {renderPreviewCard('back')}
        </Animated.View>

        <GuideTarget id="img.dock" style={styles.dockWrapper}>
          {renderDockCard('front')}
          {renderDockCard('back')}
        </GuideTarget>
      </View>
    </View>
  );
};

export default ImagePreviewStage;

import React, { useCallback, useMemo, useState } from 'react';
import {
  type LayoutChangeEvent,
  PanResponder,
  Pressable,
  TouchableOpacity,
  useWindowDimensions,
  View,
} from 'react-native';
import Animated, {
  FadeIn,
  LinearTransition,
  ZoomIn as ReanimatedZoomIn,
} from 'react-native-reanimated';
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
  const activeUri = activeSide === 'front' ? pillImages.front : pillImages.back;

  const swipeResponder = useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponder: (_, gestureState) =>
          hasBothImages &&
          Math.abs(gestureState.dx) > 16 &&
          Math.abs(gestureState.dx) > Math.abs(gestureState.dy) * 1.5,
        onPanResponderRelease: (_, gestureState) => {
          if (!hasBothImages) return;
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
    [activeSide, hasBothImages, setActiveSide],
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

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <BaseText size={18} weight="bold" style={styles.title}>
          알약 사진
        </BaseText>
      </View>

      <View style={styles.stageArea} onLayout={handleStageLayout}>
        <View
          style={[
            styles.previewFrame,
            { width: previewSize, height: previewSize },
          ]}
          {...(hasBothImages ? swipeResponder.panHandlers : {})}
        >
          {activeUri ? (
            <Animated.View
              key={`${activeSide}-${activeUri}`}
              entering={FadeIn.duration(220)}
              style={styles.filledCard}
            >
              <Animated.View
                entering={ReanimatedZoomIn.duration(220)}
                style={styles.filledInner}
              >
                <Pressable
                  style={styles.imagePressArea}
                  onPress={() => openSheet(activeSide)}
                  accessibilityRole="button"
                  accessibilityLabel={
                    activeSide === 'front'
                      ? '앞면 사진 변경 또는 추가'
                      : '뒷면 사진 변경 또는 추가'
                  }
                >
                  <Image
                    source={{ uri: activeUri }}
                    style={styles.previewImage}
                    contentFit="cover"
                    cachePolicy="memory"
                  />
                </Pressable>

                <View style={styles.sideBadge} pointerEvents="none">
                  <BaseText
                    size={11}
                    weight="bold"
                    style={styles.sideBadgeText}
                  >
                    {activeSide === 'front' ? '앞면' : '뒷면'}
                  </BaseText>
                </View>

                <TouchableOpacity
                  activeOpacity={0.75}
                  style={styles.removeButton}
                  hitSlop={8}
                  accessibilityRole="button"
                  accessibilityLabel="이미지 삭제"
                  onPress={() =>
                    pillImageStoreActions.handleImageRemove(activeSide)
                  }
                >
                  <X
                    size={fontPx(16)}
                    color={COLOR['white']}
                    strokeWidth={2.8}
                  />
                </TouchableOpacity>

                <TouchableOpacity
                  activeOpacity={0.8}
                  style={styles.zoomButton}
                  hitSlop={8}
                  accessibilityRole="button"
                  accessibilityLabel="이미지 확대 보기"
                  onPress={() => setDetailViewerSide(activeSide)}
                >
                  <ZoomIn
                    size={fontPx(18)}
                    color={COLOR_TEXT['title']}
                    strokeWidth={2.4}
                  />
                </TouchableOpacity>
              </Animated.View>
            </Animated.View>
          ) : (
            <Pressable
              style={styles.emptyCard}
              onPress={() => openSheet(activeSide)}
              accessibilityRole="button"
              accessibilityLabel={
                activeSide === 'front' ? '앞면 사진 추가' : '뒷면 사진 추가'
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
                {activeSide === 'front'
                  ? '알약 사진을 등록해 주세요'
                  : '뒷면 사진을 등록해 주세요'}
              </BaseText>
              <BaseText size={12} weight="medium" style={styles.emptyDesc}>
                {activeSide === 'front'
                  ? '1장만으로도 검색할 수 있어요'
                  : '뒷면을 추가하면 더 정확하게 찾아요 (선택)'}
              </BaseText>
            </Pressable>
          )}
        </View>

        <GuideTarget id="img.dock" style={styles.dockWrapper}>
          {renderDockCard('front')}
          {renderDockCard('back')}
        </GuideTarget>
      </View>
    </View>
  );
};

export default ImagePreviewStage;

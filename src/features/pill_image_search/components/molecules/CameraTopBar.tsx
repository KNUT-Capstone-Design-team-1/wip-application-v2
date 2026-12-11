import React from 'react';
import { Pressable, TouchableOpacity, View } from 'react-native';
import Animated, {
  FadeIn,
  LinearTransition,
  ZoomIn,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { X, Zap, ZapOff } from 'lucide-react-native';
import type { TorchMode } from 'react-native-vision-camera';
import { Image } from '@components/common/CustomImage';
import { BaseText } from '@components/common/BaseText';
import { COLOR } from '@constants/color';
import { fontPx, px } from '@utils/responsive';
import {
  usePillImageStore,
  type ImageSide,
} from '../../store/pill_image_store';
import { usePillImageActions } from '../../hooks/usePillImageActions';
import { styles } from '../../styles/organisms/CameraScreen';

interface CameraTopBarProps {
  onClose: () => void;
  torchMode: TorchMode;
  canUseTorch: boolean;
  onToggleTorch: () => void;
}

/**
 * 카메라 상단 플로팅 바
 * - 좌측 닫기 / 중앙 미니 슬롯(앞면 촬영 후 뒷면 슬롯 등장) / 우측 플래시 토글
 */
export const CameraTopBar = ({
  onClose,
  torchMode,
  canUseTorch,
  onToggleTorch,
}: CameraTopBarProps) => {
  const insets = useSafeAreaInsets();
  const { handlePreviewPress } = usePillImageActions();

  const { front: frontImage, back: backImage } = usePillImageStore(
    (state) => state.pillImages,
  );
  const direction = usePillImageStore((state) => state.direction);

  const showBackSlot = Boolean(frontImage || backImage);

  const renderSlot = (side: ImageSide, uri: string | null) => {
    const isSelected = direction === side;
    const label = side === 'front' ? '앞면' : '뒷면';

    return (
      <Pressable
        style={[styles.miniSlot, isSelected && styles.miniSlotSelected]}
        onPress={() => handlePreviewPress(side)}
        accessibilityRole="button"
        accessibilityLabel={`${label} 촬영 슬롯`}
      >
        {uri ? (
          <>
            <Image
              source={{ uri }}
              style={styles.miniSlotImage}
              contentFit="cover"
              cachePolicy="memory"
            />
            <View style={styles.miniSlotTag}>
              <BaseText size={9} weight="bold" style={styles.miniSlotTagText}>
                {label}
              </BaseText>
            </View>
          </>
        ) : (
          <BaseText size={11} weight="bold" style={styles.miniSlotLabel}>
            {label}
          </BaseText>
        )}
      </Pressable>
    );
  };

  return (
    <View
      style={[styles.topOverlay, { top: Math.max(insets.top, px(12)) + px(8) }]}
      pointerEvents="box-none"
    >
      <TouchableOpacity
        activeOpacity={0.75}
        style={styles.topIconButton}
        onPress={onClose}
        hitSlop={8}
        accessibilityRole="button"
        accessibilityLabel="카메라 닫기"
      >
        <X size={fontPx(20)} color={COLOR['white']} strokeWidth={2.6} />
      </TouchableOpacity>

      <View style={styles.slotsWrapper}>
        <Animated.View layout={LinearTransition.springify()}>
          {renderSlot('front', frontImage)}
        </Animated.View>

        {showBackSlot && (
          <Animated.View
            entering={FadeIn.duration(200)}
            layout={LinearTransition.springify()}
          >
            <Animated.View entering={ZoomIn.duration(200)}>
              {renderSlot('back', backImage)}
            </Animated.View>
          </Animated.View>
        )}
      </View>

      {canUseTorch ? (
        <TouchableOpacity
          activeOpacity={0.75}
          style={[
            styles.topIconButton,
            torchMode === 'on' && styles.topIconButtonTorchActive,
          ]}
          onPress={onToggleTorch}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel={
            torchMode === 'on' ? '플래시 끄기' : '플래시 켜기'
          }
        >
          {torchMode === 'on' ? (
            <Zap size={fontPx(18)} color={COLOR['guide']} strokeWidth={2.4} />
          ) : (
            <ZapOff
              size={fontPx(18)}
              color={COLOR['white']}
              strokeWidth={2.2}
            />
          )}
        </TouchableOpacity>
      ) : (
        <View style={styles.topIconPlaceholder} />
      )}
    </View>
  );
};

import React, { useCallback, useEffect, useMemo, useRef } from 'react';
import { TouchableOpacity, View } from 'react-native';
import { Camera, ChevronRight, Image as ImageIcon } from 'lucide-react-native';
import { BaseBottomSheet } from '@components/common/BaseBottomSheet';
import { BaseText } from '@components/common/BaseText';
import { COLOR, COLOR_BG } from '@constants/color';
import { fontPx } from '@utils/responsive';
import { useImageSourceBottomSheetStore } from '../../store/image_source_bottom_sheet_store';
import { usePillImageStore } from '../../store/pill_image_store';
import { usePillImageSourceActions } from '../../hooks/usePillImageActions';
import { styles } from '../../styles/organisms/ImageSourceBottomSheet';

/**
 * 촬영·앨범·파일 탐색기를 단일 시트로 통합한 이미지 소스 선택 BottomSheet.
 * 시트 닫힘 애니메이션 완료 후(onCloseComplete) 네이티브 피커/카메라를 실행해 iOS 충돌을 방지합니다.
 */
const ImageSourceBottomSheet = () => {
  const isSheetOpen = useImageSourceBottomSheetStore(
    (state) => state.isSheetOpen,
  );
  const targetSide = useImageSourceBottomSheetStore(
    (state) => state.targetSide,
  );
  const closeSheet = useImageSourceBottomSheetStore(
    (state) => state.closeSheet,
  );

  const pillImages = usePillImageStore((state) => state.pillImages);
  const { handleSourceCamera, handleSourcePick } = usePillImageSourceActions();

  const pendingActionRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    if (isSheetOpen) {
      pendingActionRef.current = null;
    }
  }, [isSheetOpen]);

  const title = useMemo(() => {
    if (targetSide === 'front') {
      return pillImages.front ? '앞면 사진 변경' : '사진 추가하기';
    }
    return pillImages.back ? '뒷면 사진 변경' : '뒷면 사진 추가';
  }, [targetSide, pillImages.front, pillImages.back]);

  const scheduleActionAndClose = useCallback(
    (action: () => void) => {
      pendingActionRef.current = action;
      closeSheet();
    },
    [closeSheet],
  );

  const handleCloseComplete = useCallback(() => {
    const action = pendingActionRef.current;
    pendingActionRef.current = null;
    action?.();
  }, []);

  return (
    <BaseBottomSheet
      visible={isSheetOpen}
      onClose={closeSheet}
      onCloseComplete={handleCloseComplete}
      containerStyle={styles.bottomSheetContainer}
    >
      <View style={styles.contentWrapper}>
        <View style={styles.header}>
          <BaseText weight="bold" size={18} style={styles.title}>
            {title}
          </BaseText>
          <BaseText weight="medium" size={13} style={styles.subtitle}>
            원하는 방법으로 알약 사진을 불러와 주세요.
          </BaseText>
        </View>

        <View style={styles.actionButtonsWrapper}>
          <TouchableOpacity
            activeOpacity={0.7}
            style={[styles.button, { backgroundColor: COLOR_BG['btnDark'] }]}
            onPress={() =>
              scheduleActionAndClose(() => {
                handleSourceCamera(targetSide);
              })
            }
          >
            <Camera size={fontPx(22)} color={COLOR['white']} />
            <BaseText size={16} weight="bold" style={styles.buttonText}>
              촬영하기
            </BaseText>
          </TouchableOpacity>

          <TouchableOpacity
            activeOpacity={0.7}
            style={[
              styles.button,
              { backgroundColor: COLOR_BG['btnSecondary'] },
            ]}
            onPress={() =>
              scheduleActionAndClose(() => {
                handleSourcePick('album', targetSide);
              })
            }
          >
            <ImageIcon size={fontPx(22)} color={COLOR['white']} />
            <BaseText size={16} weight="bold" style={styles.buttonText}>
              앨범에서 선택하기
            </BaseText>
          </TouchableOpacity>
        </View>

        <View style={styles.divider} />

        <View style={styles.explorerButtonWrapper}>
          <BaseText size={14} weight="semiBold" style={styles.explorerInfoText}>
            앨범에 모든 사진이 표시되지 않았나요?
          </BaseText>
          <TouchableOpacity
            activeOpacity={0.7}
            style={styles.explorerButton}
            hitSlop={8}
            onPress={() =>
              scheduleActionAndClose(() => {
                handleSourcePick('file', targetSide);
              })
            }
          >
            <BaseText size={14} weight="bold" style={styles.explorerButtonText}>
              파일 탐색기에서 선택하기
            </BaseText>
            <ChevronRight
              size={fontPx(16)}
              color={COLOR['secondary']}
              strokeWidth={fontPx(3)}
            />
          </TouchableOpacity>
        </View>
      </View>
    </BaseBottomSheet>
  );
};

export default ImageSourceBottomSheet;

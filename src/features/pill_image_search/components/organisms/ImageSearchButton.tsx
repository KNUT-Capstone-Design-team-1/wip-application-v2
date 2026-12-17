import React from 'react';
import { TouchableOpacity, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BaseText } from '@components/common/BaseText';
import { usePillImageSearchAction } from '@features/pill_image_search/hooks/usePillImageActions';
import { usePillImageStore } from '@features/pill_image_search/store/pill_image_store';
import { styles } from '@features/pill_image_search/styles/organisms/ImageSearchButton';
import { COLOR_BG, COLOR_TEXT } from '@constants/color';
import { GuideTarget } from '@features/guide';
import { px } from '@utils/responsive';

// 하단 고정 검색하기 버튼 푸터 (1장 이상 등록 시 활성화)
const ImageSearchButton = () => {
  const insets = useSafeAreaInsets();
  const { handleSearch } = usePillImageSearchAction();
  const pillImages = usePillImageStore((state) => state.pillImages);

  const hasAnyImage = Boolean(pillImages.front || pillImages.back);

  return (
    <View
      style={[styles.footerContainer, { paddingBottom: insets.bottom + px(8) }]}
    >
      <GuideTarget id="img.search" style={styles.buttonWrapper}>
        <TouchableOpacity
          activeOpacity={0.7}
          style={[
            styles.searchButton,
            !hasAnyImage && { backgroundColor: COLOR_BG['btnDisabled'] },
          ]}
          onPress={handleSearch}
          disabled={!hasAnyImage}
          accessibilityRole="button"
          accessibilityState={{ disabled: !hasAnyImage }}
        >
          <BaseText
            size={18}
            weight="bold"
            style={[
              styles.searchButtonText,
              !hasAnyImage && { color: COLOR_TEXT['disabled'] },
            ]}
          >
            검색하기
          </BaseText>
        </TouchableOpacity>
      </GuideTarget>
    </View>
  );
};

export default ImageSearchButton;

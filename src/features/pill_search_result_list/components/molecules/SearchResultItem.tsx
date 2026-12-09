import { memo, useMemo, useState } from 'react';
import { Image } from '@components/common/CustomImage';
import { View } from 'react-native';
import { BaseText } from '@components/common/BaseText';
import SearchListRow from '@features/shared/components/SearchListRow';
import { styles } from '@features/pill_search_result_list/styles/molecules/SearchResultItem';
import { IResultItemProps } from '@features/pill_search_result_list/types/pill_search_result_list';
import { IPillData } from '@services/database/types';
import {
  normalizeImageUri,
  DEFAULT_PILL_BLURHASH,
} from '@features/pill_search_result_list/utils/pill_image_util';
import SearchResultAdItem from './SearchResultAdItem';
import PillImageFallback from '@components/common/PillImageFallback';

interface IPillThumbnail {
  imageUri?: string | null;
  itemSeq: string;
  shouldLoadImage?: boolean;
  onImageLoad?: (itemSeq: string) => void;
}

// 알약 썸네일 이미지 컴포넌트
const PillThumbnail = ({
  imageUri,
  itemSeq,
  shouldLoadImage = true,
  onImageLoad,
}: IPillThumbnail) => {
  const normalizedUri = useMemo(() => normalizeImageUri(imageUri), [imageUri]);

  const [failedUri, setFailedUri] = useState<string | null>(null);

  // FlashList 재활용 및 스크롤 중 깜빡임 방지를 위한 동기적 래치 (커밋 전 즉시 재계산으로 2차 커밋 방지)
  const [loadedSeq, setLoadedSeq] = useState<string | null>(
    shouldLoadImage ? itemSeq : null,
  );
  if (shouldLoadImage && loadedSeq !== itemSeq) {
    setLoadedSeq(itemSeq);
  }
  const isImageActive = shouldLoadImage || loadedSeq === itemSeq;

  return (
    <View style={styles.searchItemImage}>
      {normalizedUri && failedUri !== normalizedUri ? (
        isImageActive ? (
          <Image
            source={{ uri: normalizedUri }}
            placeholder={{ blurhash: DEFAULT_PILL_BLURHASH }}
            placeholderContentFit="cover"
            transition={200}
            style={styles.image}
            contentFit="cover"
            recyclingKey={itemSeq}
            cachePolicy={'memory-disk'}
            priority={'low'}
            onLoad={() => onImageLoad?.(itemSeq)}
            onError={() => setFailedUri(normalizedUri)}
          />
        ) : null
      ) : (
        <View style={styles.fallbackImageContainer}>
          <PillImageFallback />
        </View>
      )}
    </View>
  );
};

// 알약 상세 정보 텍스트 컴포넌트
const PillInfo = ({ pill }: { pill: IPillData }) => {
  const itemNames = pill.ITEM_NAME.split(/(?=\()/, 2);

  // word-break keep-all
  const formattedKeyword = useMemo(() => {
    if (!pill.EFFECT_KEYWORD) return '';
    return pill.EFFECT_KEYWORD.split(',')
      .map((word) => word.trim().split('').join('\u2060'))
      .join(' · ');
  }, [pill.EFFECT_KEYWORD]);

  return (
    <View style={styles.searchItemContents}>
      <View style={styles.infoTitleWrapper}>
        <BaseText
          style={styles.searchItemTitle}
          weight="semiBold"
          size={14}
          numberOfLines={1}
        >
          {itemNames[0]}
        </BaseText>
      </View>
      <BaseText
        style={styles.searchItemEffectKeyword}
        weight="regular"
        size={12}
        numberOfLines={2}
        ellipsizeMode="tail"
        lineBreakStrategyIOS="hangul-word"
        textBreakStrategy="highQuality"
      >
        {formattedKeyword}
      </BaseText>
      <View style={styles.infoBottomWrapper}>
        <View style={styles.infoPrintWrapper}>
          <BaseText
            style={styles.searchItemPrintText}
            weight="medium"
            size={11}
          >
            {pill.PRINT_FRONT || '없음'}
          </BaseText>
          <View style={styles.infoSeparator} />
          <BaseText
            style={styles.searchItemPrintText}
            weight="medium"
            size={11}
          >
            {pill.PRINT_BACK || '없음'}
          </BaseText>
        </View>
        <BaseText
          style={styles.searchItemEtcOtcCode}
          weight="bold"
          size={11}
          numberOfLines={1}
        >
          {pill.ETC_OTC_CODE}
        </BaseText>
      </View>
    </View>
  );
};

const SearchResultItem = ({
  type = 'item',
  resultItem,
  itemClickHandler,
  shouldLoadImage = true,
  onImageLoad,
  adId,
  isScrolling = false,
}: IResultItemProps) => {
  if (type === 'ads') {
    if (!adId) return null;
    return (
      <SearchResultAdItem key={adId} adId={adId} isScrolling={isScrolling} />
    );
  }

  if (!resultItem || !itemClickHandler) {
    return null;
  }

  return (
    <SearchListRow
      style={styles.searchItemWrapper}
      onPress={() =>
        itemClickHandler(resultItem.ITEM_SEQ, resultItem.ITEM_IMAGE)
      }
      leading={
        <PillThumbnail
          key={resultItem.ITEM_SEQ}
          imageUri={resultItem.ITEM_IMAGE}
          itemSeq={resultItem.ITEM_SEQ}
          shouldLoadImage={shouldLoadImage}
          onImageLoad={onImageLoad}
        />
      }
    >
      <PillInfo pill={resultItem} />
    </SearchListRow>
  );
};

export default memo(SearchResultItem, (prev, next) => {
  if (prev.type !== next.type) return false;

  // 1. 광고 아이템일 때: 가시성은 Zustand 스토어에서 슬롯별 독립 구독
  if (prev.type === 'ads') {
    return prev.adId === next.adId && prev.isScrolling === next.isScrolling;
  }

  // 2. 일반 알약 아이템일 때: 광고 상태 변화로 인한 무차별 리렌더링 완전 차단
  return (
    prev.resultItem?.ITEM_SEQ === next.resultItem?.ITEM_SEQ &&
    prev.shouldLoadImage === next.shouldLoadImage &&
    prev.itemClickHandler === next.itemClickHandler
  );
});

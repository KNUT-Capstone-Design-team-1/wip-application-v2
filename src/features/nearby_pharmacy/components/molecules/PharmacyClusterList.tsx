import React, { memo, useCallback, useMemo } from 'react';
import { View } from 'react-native';
import { FlashList, type ListRenderItem } from '@shopify/flash-list';
import { INearbyPharmacies } from '@services/database/types';
import { IPharmacyClusterListProps } from '@features/nearby_pharmacy/types/pharmacy_ui_type';
import PharmacyClusterListHeader from '@features/nearby_pharmacy/components/atoms/PharmacyClusterListHeader';
import { styles } from '@features/nearby_pharmacy/styles/PharmacyClusterList';
import PharmacyClusterListItem from '@features/nearby_pharmacy/components/atoms/PharmacyClusterListItem';
import { CLUSTER_LIST_MAX_HEIGHT } from '@features/nearby_pharmacy/constants/ui';
import { px } from '@utils/responsive';
import { getFormattedDistance } from '@utils/location';
import { isPharmacyOpenNow } from '@features/nearby_pharmacy/utils/business_hours';
import { usePharmacyCurrentTime } from '@features/nearby_pharmacy/hooks/use_pharmacy_current_time';

const ESTIMATED_ITEM_HEIGHT = px(68);
const HEADER_AND_PADDING_HEIGHT = px(44);
const LIST_VIEWPORT_MAX_HEIGHT = Math.max(
  ESTIMATED_ITEM_HEIGHT,
  CLUSTER_LIST_MAX_HEIGHT - HEADER_AND_PADDING_HEIGHT,
);

const pharmacyKeyExtractor = (item: INearbyPharmacies) => item.id;

// 클러스터 마커를 클릭했을 때 겹쳐 있는 약국들의 목록을 하단에 보여주는 리스트 컴포넌트
const PharmacyClusterList = ({
  pharmacies,
  onPharmacyPress,
  onClosePress,
}: IPharmacyClusterListProps) => {
  // 리스트 전체에서 단 1회만 시간 구독 (개별 아이템 다중 구독 방지)
  const currentTime = usePharmacyCurrentTime();

  const listViewportStyle = useMemo(
    () => ({
      height: Math.min(
        pharmacies.length * ESTIMATED_ITEM_HEIGHT,
        LIST_VIEWPORT_MAX_HEIGHT,
      ),
    }),
    [pharmacies.length],
  );

  const renderItem: ListRenderItem<INearbyPharmacies> = useCallback(
    ({ item, index }) => {
      const isLast = index === pharmacies.length - 1;
      const distanceText =
        typeof item.distance === 'number'
          ? getFormattedDistance(item.distance)
          : '';
      const isOpen = isPharmacyOpenNow(
        item.openTime,
        item.closeTime,
        currentTime,
      );

      return (
        <PharmacyClusterListItem
          pharmacy={item}
          isLast={isLast}
          isOpen={isOpen}
          distanceText={distanceText}
          onPress={onPharmacyPress}
        />
      );
    },
    [pharmacies.length, currentTime, onPharmacyPress],
  );

  return (
    <View style={styles.clusterListContainer}>
      <PharmacyClusterListHeader
        count={pharmacies.length}
        onClosePress={onClosePress}
      />
      <View style={listViewportStyle}>
        <FlashList
          data={pharmacies}
          renderItem={renderItem}
          keyExtractor={pharmacyKeyExtractor}
          extraData={currentTime}
          showsVerticalScrollIndicator={true}
          keyboardShouldPersistTaps="handled"
        />
      </View>
    </View>
  );
};

export default memo(PharmacyClusterList);

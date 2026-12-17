import React, { memo, useMemo, useCallback } from 'react';
import { Marker, MarkerPressEvent } from 'react-native-maps';
import { IPharmacyMarkerProps } from '@features/nearby_pharmacy/types/pharmacy_map_type';
import {
  MARKER_ANCHOR_SELECTED,
  MARKER_ANCHOR_UNSELECTED,
  MARKER_CENTER_OFFSET,
  MARKER_Z_INDEX_SELECTED,
  MARKER_Z_INDEX_UNSELECTED,
  MARKER_SELECTED_IMAGE,
  MARKER_UNSELECTED_IMAGE,
} from '@features/nearby_pharmacy/constants/map';

// 개별 약국 마커 컴포넌트 (정적 이미지 마커 적용으로 깜빡임 및 기본 빨간 핀 노출 방지)
const PharmacyMarker = ({
  latitude,
  longitude,
  pharmacy,
  selected,
  opacity = 1,
  onPress,
}: IPharmacyMarkerProps) => {
  const coordinate = useMemo(
    () => ({ latitude, longitude }),
    [latitude, longitude],
  );

  const handlePress = useCallback(
    (e: MarkerPressEvent) => {
      e?.stopPropagation?.();
      if (pharmacy) {
        onPress(pharmacy);
      }
    },
    [onPress, pharmacy],
  );

  return (
    <Marker
      coordinate={coordinate}
      stopPropagation={true}
      onPress={handlePress}
      image={selected ? MARKER_SELECTED_IMAGE : MARKER_UNSELECTED_IMAGE}
      tracksViewChanges={false}
      anchor={selected ? MARKER_ANCHOR_SELECTED : MARKER_ANCHOR_UNSELECTED}
      centerOffset={MARKER_CENTER_OFFSET}
      zIndex={selected ? MARKER_Z_INDEX_SELECTED : MARKER_Z_INDEX_UNSELECTED}
      opacity={opacity}
    />
  );
};

export default memo(PharmacyMarker);

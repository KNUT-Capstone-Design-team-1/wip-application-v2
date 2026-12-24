import React, { memo, useMemo, useCallback } from 'react';
import { Image, Platform } from 'react-native';
import { Marker, MarkerPressEvent } from 'react-native-maps';
import { IPharmacyMarkerProps } from '@features/nearby_pharmacy/types/pharmacy_map_type';
import {
  MARKER_ANCHOR_SELECTED,
  MARKER_ANCHOR_UNSELECTED,
  MARKER_CENTER_OFFSET,
  MARKER_SELECTED_IOS_CENTER_OFFSET,
  MARKER_SELECTED_SIZE,
  MARKER_UNSELECTED_SIZE,
  MARKER_Z_INDEX_SELECTED,
  MARKER_Z_INDEX_UNSELECTED,
  MARKER_SELECTED_IMAGE,
  MARKER_UNSELECTED_IMAGE,
} from '@features/nearby_pharmacy/constants/map';

// 개별 약국 마커 컴포넌트
// Android: 정적 image prop으로 깜빡임 및 기본 빨간 핀 노출 방지
// iOS: RN 0.88 Bridgeless 환경에서 react-native-maps의 [RCTBridge currentBridge]가 nil을 반환해
//      image prop 로드가 실패하므로(#5912/#6047) 자식 <Image>로 우회 렌더링
const PharmacyMarker = ({
  latitude,
  longitude,
  pharmacy,
  selected,
  opacity = 1,
  onPress,
}: IPharmacyMarkerProps) => {
  const isIOS = Platform.OS === 'ios';
  const markerImage = selected
    ? MARKER_SELECTED_IMAGE
    : MARKER_UNSELECTED_IMAGE;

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
      image={isIOS ? undefined : markerImage}
      tracksViewChanges={false}
      anchor={selected ? MARKER_ANCHOR_SELECTED : MARKER_ANCHOR_UNSELECTED}
      centerOffset={
        isIOS && selected
          ? MARKER_SELECTED_IOS_CENTER_OFFSET
          : MARKER_CENTER_OFFSET
      }
      zIndex={selected ? MARKER_Z_INDEX_SELECTED : MARKER_Z_INDEX_UNSELECTED}
      opacity={opacity}
    >
      {isIOS && (
        <Image
          source={markerImage}
          style={selected ? MARKER_SELECTED_SIZE : MARKER_UNSELECTED_SIZE}
          resizeMode="contain"
        />
      )}
    </Marker>
  );
};

export default memo(PharmacyMarker);

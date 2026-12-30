import React, { memo, useMemo } from 'react';
import MapView from 'react-native-maps';
import { styles } from '@features/nearby_pharmacy/styles/NearbyPharmacyScreen';
import { bottomTabSize } from '@constants/size';
import { MAP_CAMERA_ZOOM_RANGE } from '@features/nearby_pharmacy/constants/map';
import { IPharmacyMapProps } from '@features/nearby_pharmacy/types/pharmacy_map_type';
import {
  filterValidClusterItems,
  getPharmacyCoordinate,
} from '@features/nearby_pharmacy/utils/map_marker';
import { renderPharmacyMarkers } from '@features/nearby_pharmacy/components/organisms/render_pharmacy_markers';

// MapView를 감싸고 지도 뷰포트 및 렌더링을 담당하는 컴포넌트
const PharmacyMap = ({
  mapRef,
  initialRegion,
  onMapReady,
  onRegionChangeComplete,
  insets,
  clusters,
  pharmaciesById,
  selectedPharmacy,
  getClusterPharmacyIds,
  onPharmacyPress,
  onClusterPress,
}: IPharmacyMapProps) => {
  // 렌더링 전 유효한 마커 필터링
  const validItems = useMemo(
    () => filterValidClusterItems(clusters, pharmaciesById),
    [clusters, pharmaciesById],
  );

  // 선택된 약국의 좌표 계산 및 검증
  const selectedCoordinate = useMemo(
    () => getPharmacyCoordinate(selectedPharmacy),
    [selectedPharmacy],
  );

  // 선택된 약국이 클러스터 내부에 묶여 있는지 렌더 루프 밖에서 1회 계산(F-11)
  const isSelectedInCluster = useMemo(() => {
    const selectedId = selectedPharmacy?.id;

    if (!selectedId || !getClusterPharmacyIds) {
      return false;
    }

    for (const item of validItems) {
      const isCluster = 'cluster' in item.properties && item.properties.cluster;
      if (!isCluster) {
        continue;
      }

      const clusterId = item.properties.cluster_id as number;
      if (getClusterPharmacyIds(clusterId).includes(selectedId)) {
        return true;
      }
    }

    return false;
  }, [validItems, selectedPharmacy?.id, getClusterPharmacyIds]);

  const mapPadding = useMemo(
    () => ({
      top: 0,
      bottom: bottomTabSize.height + insets.bottom,
      left: 0,
      right: 0,
    }),
    [insets.bottom],
  );

  return (
    <MapView
      ref={mapRef}
      style={styles.map}
      initialRegion={initialRegion}
      onMapReady={onMapReady}
      onRegionChangeComplete={onRegionChangeComplete}
      showsUserLocation={true}
      showsMyLocationButton={false}
      moveOnMarkerPress={false}
      toolbarEnabled={false}
      userInterfaceStyle="light"
      minZoomLevel={6}
      maxZoomLevel={19}
      cameraZoomRange={MAP_CAMERA_ZOOM_RANGE}
      mapPadding={mapPadding}
    >
      {/* Fabric New Architecture 직속 자식 마커 렌더링 */}
      {renderPharmacyMarkers({
        validItems,
        pharmaciesById,
        selectedPharmacy,
        selectedCoordinate,
        isSelectedInCluster,
        onPharmacyPress,
        onClusterPress,
      })}
    </MapView>
  );
};

export default memo(PharmacyMap);

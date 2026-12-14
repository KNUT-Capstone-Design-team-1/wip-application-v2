import React, { ReactNode } from 'react';
import PharmacyMarker from '@features/nearby_pharmacy/components/atoms/PharmacyMarker';
import PharmacyClusterMarker from '@features/nearby_pharmacy/components/atoms/PharmacyClusterMarker';
import { IRenderPharmacyMarkersParams } from '@features/nearby_pharmacy/types/pharmacy_map_type';

// MapView 직속 자식 마커 배열 생성 렌더 헬퍼 함수
export const renderPharmacyMarkers = ({
  validItems,
  pharmaciesById,
  selectedPharmacy,
  selectedCoordinate,
  isSelectedInCluster,
  onPharmacyPress,
  onClusterPress,
}: IRenderPharmacyMarkersParams): ReactNode[] => {
  const markerNodes: ReactNode[] = [];
  const selectedPharmacyId = selectedPharmacy?.id;

  for (const item of validItems) {
    const [longitude, latitude] = item.geometry.coordinates;
    const isCluster = 'cluster' in item.properties && item.properties.cluster;

    // 클러스터 마커 (원시값 props + 안정적 콜백 전달로 React.memo 유지)
    if (isCluster) {
      const clusterId = item.properties.cluster_id as number;
      const pointCount = item.properties.point_count as number;

      markerNodes.push(
        <PharmacyClusterMarker
          key={`cluster-${clusterId}`}
          clusterId={clusterId}
          latitude={latitude}
          longitude={longitude}
          count={pointCount}
          onPress={onClusterPress}
        />,
      );
      continue;
    }

    // 개별 약국 마커 (선택 시 언마운트 대신 opacity=0으로 유지해 재마운트 깜빡임·빨간 핀 차단)
    const pharmacyId = item.properties.pharmacyId as string;
    const pharmacy = pharmaciesById.get(pharmacyId);

    if (!pharmacy) {
      continue;
    }

    const isSelected = selectedPharmacyId === pharmacyId;

    markerNodes.push(
      <PharmacyMarker
        key={`pharmacy-${pharmacyId}`}
        latitude={latitude}
        longitude={longitude}
        pharmacy={pharmacy}
        selected={false}
        opacity={isSelected ? 0 : 1}
        onPress={onPharmacyPress}
      />,
    );
  }

  // 상주(Persistent) 선택 마커: zIndex=999와 선택 아이콘 비트맵을 네이티브 메모리에 유지해
  // 선택·해제 시 깜빡임과 1프레임 기본 빨간 핀을 차단한다.
  // 미선택 또는 클러스터 포함 시 한국 뷰포트 밖 (0, 0) + opacity=0으로 주차 (추후 fitToElements 도입 시 제외 필요).
  const shouldShowSelectedPin = Boolean(
    selectedPharmacy && selectedCoordinate && !isSelectedInCluster,
  );

  markerNodes.push(
    <PharmacyMarker
      key="selected-pharmacy-pin"
      latitude={shouldShowSelectedPin ? selectedCoordinate!.latitude : 0}
      longitude={shouldShowSelectedPin ? selectedCoordinate!.longitude : 0}
      pharmacy={shouldShowSelectedPin ? (selectedPharmacy ?? null) : null}
      selected={true}
      opacity={shouldShowSelectedPin ? 1 : 0}
      onPress={onPharmacyPress}
    />,
  );

  return markerNodes;
};

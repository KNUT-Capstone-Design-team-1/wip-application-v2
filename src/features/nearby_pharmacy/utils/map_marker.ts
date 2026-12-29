import { LatLng } from 'react-native-maps';
import { INearbyPharmacies } from '@services/database/types';
import { TPharmacyClusterItem } from '@features/nearby_pharmacy/types/pharmacy_map_type';
import { CLUSTER_PRESS_MAX_LAT_OFFSET_RATIO } from '@features/nearby_pharmacy/constants/map';

// 하단 클러스터 목록 높이의 절반만큼 마커를 위로 띄우기 위한 위도 오프셋 계산
export const calculateOverlayCenterLatOffset = (
  latitudeDelta: number,
  overlayHeightPx: number,
  viewportHeightPx: number,
): number => {
  if (
    !Number.isFinite(latitudeDelta) ||
    latitudeDelta <= 0 ||
    !Number.isFinite(overlayHeightPx) ||
    overlayHeightPx <= 0 ||
    !Number.isFinite(viewportHeightPx) ||
    viewportHeightPx <= 0
  ) {
    return 0;
  }

  const halfOverlayRatio = Math.min(
    overlayHeightPx / 2 / viewportHeightPx,
    CLUSTER_PRESS_MAX_LAT_OFFSET_RATIO,
  );

  return latitudeDelta * halfOverlayRatio;
};

// 위경도 좌표 유효성 검증
export const isValidCoordinate = (
  latitude: number,
  longitude: number,
): boolean => {
  return (
    Number.isFinite(latitude) &&
    Number.isFinite(longitude) &&
    latitude >= -90 &&
    latitude <= 90 &&
    longitude >= -180 &&
    longitude <= 180
  );
};

// 약국 객체에서 유효한 위경도 좌표 추출
export const getPharmacyCoordinate = (
  pharmacy: INearbyPharmacies | null | undefined,
): LatLng | null => {
  if (!pharmacy) {
    return null;
  }

  const latitude = parseFloat(pharmacy.Y);
  const longitude = parseFloat(pharmacy.X);

  if (!isValidCoordinate(latitude, longitude)) {
    return null;
  }

  return { latitude, longitude };
};

// 지도에 렌더링할 유효한 클러스터 및 개별 마커 아이템 필터링
export const filterValidClusterItems = (
  clusters: TPharmacyClusterItem[],
  pharmaciesById: Map<string, INearbyPharmacies>,
): TPharmacyClusterItem[] => {
  return clusters.filter((item) => {
    const [longitude, latitude] = item.geometry.coordinates;

    if (!isValidCoordinate(latitude, longitude)) {
      return false;
    }

    const isCluster = 'cluster' in item.properties && item.properties.cluster;

    if (isCluster) {
      return true;
    }

    const pharmacyId = item.properties.pharmacyId as string;

    return Boolean(pharmaciesById.get(pharmacyId));
  });
};

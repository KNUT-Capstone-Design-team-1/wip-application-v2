import React, { useState, useCallback, useRef, useLayoutEffect } from 'react';
import { LayoutChangeEvent, Platform, View } from 'react-native';
import { Region } from 'react-native-maps';
import { useNearbyPharmacy } from '@features/nearby_pharmacy/hooks/use_nearby_pharmacy';
import { usePharmacyClusters } from '@features/nearby_pharmacy/hooks/use_pharmacy_clusters';
import { useClusterSelection } from '@features/nearby_pharmacy/hooks/use_cluster_selection';
import { useResearchPharmacy } from '@features/nearby_pharmacy/hooks/use_research_pharmacy';
import { useStockInquiry } from '@features/nearby_pharmacy/hooks/use_stock_inquiry';
import { usePharmacyOpenFilter } from '@features/nearby_pharmacy/hooks/use_pharmacy_open_filter';
import { styles } from '@features/nearby_pharmacy/styles/NearbyPharmacyScreen';
import { bottomTabSize } from '@constants/size';
import {
  REGION_CHANGE_COORD_EPSILON,
  REGION_CHANGE_DELTA_RATIO_EPSILON,
} from '@features/nearby_pharmacy/constants/map';
import { ILastFetchedCenter } from '@features/nearby_pharmacy/types/pharmacy_domain_type';
import ResearchHereButton from '@features/nearby_pharmacy/components/atoms/ResearchHereButton';
import PharmacyMap from '@features/nearby_pharmacy/components/organisms/PharmacyMap';
import PharmacyMapBottomOverlay from '@features/nearby_pharmacy/components/organisms/PharmacyMapBottomOverlay';
import StockInquirySummaryModal from '@features/nearby_pharmacy/components/molecules/StockInquirySummaryModal';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

// 미세한 부동소수점 흔들림으로 인한 불필요한 클러스터 재연산·리렌더 차단
const hasMeaningfulRegionChange = (prev: Region, next: Region): boolean => {
  const latDiff = Math.abs(prev.latitude - next.latitude);
  const lngDiff = Math.abs(prev.longitude - next.longitude);
  const latDeltaRatio =
    Math.abs(prev.latitudeDelta - next.latitudeDelta) /
    Math.max(prev.latitudeDelta, 1e-6);
  const lngDeltaRatio =
    Math.abs(prev.longitudeDelta - next.longitudeDelta) /
    Math.max(prev.longitudeDelta, 1e-6);

  return (
    latDiff >= REGION_CHANGE_COORD_EPSILON ||
    lngDiff >= REGION_CHANGE_COORD_EPSILON ||
    latDeltaRatio >= REGION_CHANGE_DELTA_RATIO_EPSILON ||
    lngDeltaRatio >= REGION_CHANGE_DELTA_RATIO_EPSILON
  );
};

// 주변 약국 지도 화면 컴포넌트
const NearbyPharmacyScreen = () => {
  // 약국 데이터 및 위치 관련 전역 훅
  const {
    mapRef,
    initialRegion,
    focusMapOnCoordinate,
    syncViewportLatitudeDelta,
    syncViewportHeight,
    syncClusterListHeight,
    consumeProgrammaticMove,
    pharmacies,
    loading,
    selectedPharmacy,
    clusterPharmacies,
    handleLocate,
    handleMapReady,
    handleCopy,
    handleMarkerPress,
    handleCloseInfoCard,
    openClusterList,
    closeClusterList,
    handleClusterPharmacySelect,
    fetchPharmacies,
    lastFetchedCenter,
  } = useNearbyPharmacy();

  // 재고 문의 모드 훅
  const { isStockInquiryMode, pillContext, handleStockInquiryCall } =
    useStockInquiry();

  // 재고 문의 요약 모달 표시 여부 상태
  const [inquiryModalVisible, setInquiryModalVisible] = useState(false);

  // 안전 영역(노치 등) 여백 값 및 하단 탭 오버레이 여백
  const insets = useSafeAreaInsets();
  const bottomInset = bottomTabSize.height + insets.bottom;

  // Android는 mapPadding.bottom만큼 가시 영역이 축소되고, iOS는 전체 MapView 높이 기준
  const handleContainerLayout = useCallback(
    (e: LayoutChangeEvent) => {
      const containerHeight = e.nativeEvent.layout.height;
      const effectiveViewportHeight =
        Platform.OS === 'android'
          ? Math.max(containerHeight - bottomInset, 1)
          : containerHeight;
      syncViewportHeight(effectiveViewportHeight);
    },
    [bottomInset, syncViewportHeight],
  );

  // 현재 지도 화면의 위경도 및 줌(Delta) 상태
  const [region, setRegion] = useState<Region>(initialRegion);
  const regionRef = useRef<Region>(initialRegion);
  const lastFetchedCenterRef = useRef<ILastFetchedCenter | null>(
    lastFetchedCenter,
  );
  // 사용자가 직접 지도를 움직였을 때의 기준 조회 좌표 (코드 카메라 이동과 구분 · SE-12)
  const [userMovedFromCenter, setUserMovedFromCenter] =
    useState<ILastFetchedCenter | null>(null);

  useLayoutEffect(() => {
    lastFetchedCenterRef.current = lastFetchedCenter;
  }, [lastFetchedCenter]);

  const handleRegionChangeComplete = useCallback(
    (nextRegion: Region) => {
      // 미세 변동(초기 마운트 이벤트 포함)이 programmatic move 플래그를 조기 소비하지 않도록 먼저 필터링
      if (!hasMeaningfulRegionChange(regionRef.current, nextRegion)) {
        return;
      }

      const wasProgrammatic = consumeProgrammaticMove();

      regionRef.current = nextRegion;
      syncViewportLatitudeDelta(nextRegion.latitudeDelta);
      setRegion(nextRegion);
      setUserMovedFromCenter(
        wasProgrammatic ? null : lastFetchedCenterRef.current,
      );
    },
    [consumeProgrammaticMove, syncViewportLatitudeDelta],
  );

  // 영업 중인 약국만 표시 필터 상태 및 필터링된 약국 목록 훅
  const { isOpenOnly, displayedPharmacies, handleToggleOpenOnly } =
    usePharmacyOpenFilter(pharmacies, handleCloseInfoCard);

  // 필터링된 약국 데이터를 기반으로 클러스터(묶음) 생성
  const { clusters, getClusterPharmacyIds } = usePharmacyClusters(
    displayedPharmacies,
    region,
  );

  // 클러스터 마커 선택 시 하단 리스트 노출 및 중앙 이동 로직
  const { pharmaciesById, handleClusterPress } = useClusterSelection({
    pharmacies: displayedPharmacies,
    getClusterPharmacyIds,
    openClusterList,
    onFocusCoordinate: focusMapOnCoordinate,
  });

  // 사용자가 지도를 일정 거리 이상 이동했을 때 "현재 지도에서 검색" 버튼 표시 로직
  const { shouldResearch, handleResearchHere } = useResearchPharmacy(
    region,
    lastFetchedCenter,
    fetchPharmacies,
    handleCloseInfoCard,
    isOpenOnly,
  );

  const isUserMovedSinceLastFetch =
    userMovedFromCenter !== null && userMovedFromCenter === lastFetchedCenter;

  // 재고 문의 모달 열기 핸들러
  const handleOpenInquiryModal = useCallback(() => {
    setInquiryModalVisible(true);
  }, []);

  // 재고 문의 모달 닫기 핸들러
  const handleCloseInquiryModal = useCallback(() => {
    setInquiryModalVisible(false);
  }, []);

  return (
    <View style={styles.container} onLayout={handleContainerLayout}>
      {/* 지도 및 마커 렌더링 영역 (초기 위치 대기 없이 즉시 마운트 · F-12) */}
      <PharmacyMap
        mapRef={mapRef}
        initialRegion={initialRegion}
        onMapReady={handleMapReady}
        onRegionChangeComplete={handleRegionChangeComplete}
        insets={insets}
        clusters={clusters}
        pharmaciesById={pharmaciesById}
        selectedPharmacy={selectedPharmacy}
        getClusterPharmacyIds={getClusterPharmacyIds}
        onPharmacyPress={handleMarkerPress}
        onClusterPress={handleClusterPress}
      />

      {/* 사용자가 직접 일정 거리 이동한 경우에만 재검색 버튼 표시(SE-12) */}
      {shouldResearch && isUserMovedSinceLastFetch && (
        <ResearchHereButton loading={loading} onPress={handleResearchHere} />
      )}

      {/* 하단 플로팅 컨트롤 및 약국 정보 오버레이 (재고 문의 모달 열림 시 숨김) */}
      {!inquiryModalVisible && (
        <PharmacyMapBottomOverlay
          bottomInset={bottomInset}
          isOpenOnly={isOpenOnly}
          onToggleOpenOnly={handleToggleOpenOnly}
          onLocate={handleLocate}
          clusterPharmacies={clusterPharmacies}
          selectedPharmacy={selectedPharmacy}
          onClusterPharmacySelect={handleClusterPharmacySelect}
          onCloseClusterList={closeClusterList}
          onCopyPharmacyInfo={handleCopy}
          onClosePharmacyCard={handleCloseInfoCard}
          isStockInquiryMode={isStockInquiryMode}
          onOpenInquiryModal={handleOpenInquiryModal}
          onClusterListLayout={syncClusterListHeight}
        />
      )}

      {/* 재고 문의 요약 및 원터치 전화 모달 */}
      <StockInquirySummaryModal
        isVisible={inquiryModalVisible}
        pharmacy={selectedPharmacy}
        pillContext={pillContext}
        onClose={handleCloseInquiryModal}
        onCall={handleStockInquiryCall}
      />
    </View>
  );
};

export default NearbyPharmacyScreen;

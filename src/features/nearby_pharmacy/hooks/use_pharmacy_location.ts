import { useState, useCallback, useRef, useEffect } from 'react';
import { Dimensions } from 'react-native';
import * as Location from 'expo-location';
import MapView, { Region } from 'react-native-maps';
import { usePharmacyToast } from '@features/nearby_pharmacy/hooks/use_pharmacy_toast';
import { locationService } from '@features/nearby_pharmacy/services/location_service';
import { ICoordinate } from '@features/nearby_pharmacy/types/pharmacy_map_type';
import {
  IPharmacySearchCoordinates,
  TLocationCheckResult,
} from '@features/nearby_pharmacy/types/pharmacy_domain_type';
import {
  IFocusCoordinateOptions,
  IUsePharmacyLocationReturn,
} from '@features/nearby_pharmacy/types/nearby_pharmacy_hook_type';
import { getDistance } from '@utils/location';
import logger from '@utils/logger';
import {
  calculateOverlayCenterLatOffset,
  isValidCoordinate,
} from '@features/nearby_pharmacy/utils/map_marker';
import {
  DEFAULT_MAP_LATITUDE,
  DEFAULT_MAP_LONGITUDE,
  DEFAULT_LATITUDE_DELTA,
  DEFAULT_LONGITUDE_DELTA,
  FALLBACK_LATITUDE_DELTA,
  FALLBACK_LONGITUDE_DELTA,
  MAP_CAMERA_ANIMATE_DURATION_MS,
} from '@features/nearby_pharmacy/constants/map';
import { CLUSTER_LIST_MAX_HEIGHT } from '@features/nearby_pharmacy/constants/ui';
import { LOCATION_REFRESH_MIN_DISTANCE_M } from '@features/nearby_pharmacy/constants/search';

const INITIAL_FALLBACK_REGION: Region = {
  latitude: DEFAULT_MAP_LATITUDE,
  longitude: DEFAULT_MAP_LONGITUDE,
  latitudeDelta: FALLBACK_LATITUDE_DELTA,
  longitudeDelta: FALLBACK_LONGITUDE_DELTA,
};

const PROGRAMMATIC_MOVE_SAFETY_BUFFER_MS = 400;

// 지도 및 사용자 위치 제어를 전담하는 커스텀 훅
export const usePharmacyLocation = (
  onLocationResolved: (coords: IPharmacySearchCoordinates) => Promise<unknown>,
): IUsePharmacyLocationReturn => {
  // 토스트 메시지 훅
  const { showToast } = usePharmacyToast();

  // 지도 컴포넌트 인스턴스 참조
  const mapRef = useRef<MapView | null>(null);

  // 코드에 의한 카메라 이동(GPS 적용·현위치·클러스터 선택) 구분용 플래그(SE-12)
  const isProgrammaticMoveRef = useRef(false);
  const programmaticMoveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(
    null,
  );

  // MapView 준비 완료 여부 및 onMapReady 이전 요청된 카메라 이동 보류 큐
  // (iOS AIRMap beginLoading의 지연된 initialRegion 덮어쓰기 및 Android map==null 드롭 방지)
  const isMapReadyRef = useRef(false);
  const pendingCenterMoveRef = useRef<{
    coords: ICoordinate;
    markProgrammatic: boolean;
  } | null>(null);

  // 현재 위치 버튼 연타로 인한 중복 권한 요청·GPS 조회 방지
  const isLocatingRef = useRef(false);

  // 클러스터 선택 시 하단 목록 절반 오프셋 계산용 뷰포트·목록 높이 참조
  const currentLatitudeDeltaRef = useRef<number>(FALLBACK_LATITUDE_DELTA);
  const viewportHeightPxRef = useRef<number>(Dimensions.get('window').height);
  const clusterListHeightPxRef = useRef<number>(CLUSTER_LIST_MAX_HEIGHT);

  // 사용자 현재 위치 상태
  const [location, setLocation] = useState<Location.LocationObject | null>(
    null,
  );

  // 비차단 즉시 마운트를 위해 최초 영역은 기본 좌표로 고정하고, GPS 확보 후 animateToRegion으로 이동
  const initialRegion = INITIAL_FALLBACK_REGION;

  const clearProgrammaticMoveTimer = useCallback(() => {
    if (programmaticMoveTimerRef.current !== null) {
      clearTimeout(programmaticMoveTimerRef.current);
      programmaticMoveTimerRef.current = null;
    }
  }, []);

  const markProgrammaticMove = useCallback(
    (durationMs: number = MAP_CAMERA_ANIMATE_DURATION_MS) => {
      isProgrammaticMoveRef.current = true;
      clearProgrammaticMoveTimer();
      // onRegionChangeComplete가 발화하지 않는 예외 상황에서도 플래그가 고착되지 않도록 안전 해제
      programmaticMoveTimerRef.current = setTimeout(() => {
        isProgrammaticMoveRef.current = false;
        programmaticMoveTimerRef.current = null;
      }, durationMs + PROGRAMMATIC_MOVE_SAFETY_BUFFER_MS);
    },
    [clearProgrammaticMoveTimer],
  );

  const consumeProgrammaticMove = useCallback(() => {
    const wasProgrammatic = isProgrammaticMoveRef.current;
    if (wasProgrammatic) {
      isProgrammaticMoveRef.current = false;
      clearProgrammaticMoveTimer();
    }
    return wasProgrammatic;
  }, [clearProgrammaticMoveTimer]);

  useEffect(() => clearProgrammaticMoveTimer, [clearProgrammaticMoveTimer]);

  // 현재 뷰포트 latitudeDelta 동기화
  const syncViewportLatitudeDelta = useCallback((latitudeDelta: number) => {
    if (Number.isFinite(latitudeDelta) && latitudeDelta > 0) {
      currentLatitudeDeltaRef.current = latitudeDelta;
    }
  }, []);

  // 지도 뷰포트 실제 높이(px) 동기화
  const syncViewportHeight = useCallback((viewportHeightPx: number) => {
    if (Number.isFinite(viewportHeightPx) && viewportHeightPx > 0) {
      viewportHeightPxRef.current = viewportHeightPx;
    }
  }, []);

  // 클러스터 목록 실제 높이(px) 동기화
  const syncClusterListHeight = useCallback((heightPx: number) => {
    if (Number.isFinite(heightPx) && heightPx > 0) {
      clusterListHeightPxRef.current = heightPx;
    }
  }, []);

  // 실제 지도 카메라 이동 실행 (MapView 준비 완료 이후 호출)
  const executeCenterMapOn = useCallback(
    (coords: ICoordinate, markProgrammatic: boolean) => {
      currentLatitudeDeltaRef.current = DEFAULT_LATITUDE_DELTA;
      if (markProgrammatic) {
        markProgrammaticMove(MAP_CAMERA_ANIMATE_DURATION_MS);
      } else {
        // 직전 마커 선택 등의 programmatic 플래그가 현위치 복귀 이벤트를 덮지 않도록 해제
        consumeProgrammaticMove();
      }
      mapRef.current?.animateToRegion(
        {
          latitude: coords.latitude,
          longitude: coords.longitude,
          latitudeDelta: DEFAULT_LATITUDE_DELTA,
          longitudeDelta: DEFAULT_LONGITUDE_DELTA,
        },
        MAP_CAMERA_ANIMATE_DURATION_MS,
      );
    },
    [markProgrammaticMove, consumeProgrammaticMove],
  );

  // 지도 카메라를 지정 좌표로 이동 (onMapReady 이전에는 보류 후 준비 완료 시 실행)
  const centerMapOn = useCallback(
    (coords: ICoordinate, markProgrammatic = true) => {
      if (!isMapReadyRef.current) {
        pendingCenterMoveRef.current = { coords, markProgrammatic };
        return;
      }

      executeCenterMapOn(coords, markProgrammatic);
    },
    [executeCenterMapOn],
  );

  // MapView 준비 완료 콜백: 보류된 초기 위치 이동을 안전하게 실행
  const handleMapReady = useCallback(() => {
    isMapReadyRef.current = true;
    const pending = pendingCenterMoveRef.current;
    if (pending) {
      pendingCenterMoveRef.current = null;
      executeCenterMapOn(pending.coords, pending.markProgrammatic);
    }
  }, [executeCenterMapOn]);

  // 현재 줌을 유지한 채 마커/클러스터를 이동
  // - 개별 마커: 선택 핀이 위로 길어지므로 추가 오프셋 없이 정중앙 이동
  // - 클러스터: 원형 마커 크기 유지이므로 하단 클러스터 목록 높이의 절반만큼 위로 오프셋 적용
  const focusMapOnCoordinate = useCallback(
    (coords: ICoordinate, options?: IFocusCoordinateOptions) => {
      if (!isValidCoordinate(coords.latitude, coords.longitude)) {
        return;
      }

      const latOffset = options?.applyClusterOffset
        ? calculateOverlayCenterLatOffset(
            currentLatitudeDeltaRef.current,
            clusterListHeightPxRef.current,
            viewportHeightPxRef.current,
          )
        : 0;
      const targetLatitude = Math.max(
        -90,
        Math.min(90, coords.latitude - latOffset),
      );

      markProgrammaticMove(MAP_CAMERA_ANIMATE_DURATION_MS);
      mapRef.current?.animateCamera(
        {
          center: {
            latitude: targetLatitude,
            longitude: coords.longitude,
          },
        },
        { duration: MAP_CAMERA_ANIMATE_DURATION_MS },
      );
    },
    [markProgrammaticMove],
  );

  // 권한 실패 안내 토스트 분기 표시
  const notifyPermissionFailure = useCallback(
    (result: Extract<TLocationCheckResult, { success: false }>) => {
      if (result.reason === 'permission_denied') {
        showToast({
          type: 'default',
          message: result.canAskAgain
            ? '위치 권한이 거부되었습니다.'
            : '위치 권한이 거부되어 있습니다.\n기기 설정에서 위치 권한을 허용해 주세요.',
        });

        return;
      }

      if (result.reason === 'gps_disabled') {
        showToast({
          type: 'default',
          message: '위치 서비스(GPS)가 꺼져 있습니다.',
        });
      }
    },
    [showToast],
  );

  // 위치 권한 및 GPS 활성화 여부 확인
  const checkPermissionsAndServices =
    useCallback(async (): Promise<boolean> => {
      const checkResult = await locationService.checkLocationAvailability();

      // 권한 또는 GPS가 비활성화된 경우 early return
      if (!checkResult.success) {
        notifyPermissionFailure(checkResult);

        return false;
      }

      return true;
    }, [notifyPermissionFailure]);

  // 1. 캐시된 마지막 위치 조회 및 초기 화면 반영
  const applyCachedLocation =
    useCallback(async (): Promise<Location.LocationObject | null> => {
      const lastLocation = await locationService.getLastKnownLocation();

      // 캐시 위치가 없으면 early return
      if (!lastLocation) {
        return null;
      }

      setLocation(lastLocation);

      centerMapOn(lastLocation.coords);

      // 캐시 위치 기준 즉시 1차 약국 검색
      await onLocationResolved({
        x: lastLocation.coords.longitude,
        y: lastLocation.coords.latitude,
      });

      return lastLocation;
    }, [centerMapOn, onLocationResolved]);

  // 2. 최신 GPS 위치 탐색 및 유의미한 이동 시 재검색
  const applyFreshGpsLocation = useCallback(
    async (previousCoords: ICoordinate | null): Promise<boolean> => {
      const currentLocation =
        await locationService.getCurrentPositionWithFallback();

      // GPS 조회 실패 시 early return
      if (!currentLocation) {
        return false;
      }

      setLocation(currentLocation);

      // 이전 좌표와 비교하여 100m 이상 이동했는지 검사
      const hasSignificantMovement =
        !previousCoords ||
        getDistance(
          previousCoords.latitude,
          previousCoords.longitude,
          currentLocation.coords.latitude,
          currentLocation.coords.longitude,
        ) > LOCATION_REFRESH_MIN_DISTANCE_M;

      // 이동 거리가 기준치 미만이면 검색 생략 early return
      if (!hasSignificantMovement) {
        return true;
      }

      centerMapOn(currentLocation.coords);

      await onLocationResolved({
        x: currentLocation.coords.longitude,
        y: currentLocation.coords.latitude,
      });

      return true;
    },
    [centerMapOn, onLocationResolved],
  );

  // 현재 사용자 위치로 지도 카메라 이동 핸들러 (위치 미확보 시 권한 재요청/설정 안내 + GPS 재조회)
  const handleLocate = useCallback(() => {
    if (location) {
      // 타 지역 검색 후 현위치로 단순 복귀할 때 '현재 지도에서 검색' 버튼이 노출되도록 programmatic 이동으로 막지 않음
      centerMapOn(location.coords, false);
      return;
    }

    if (isLocatingRef.current) {
      return;
    }

    isLocatingRef.current = true;

    void (async () => {
      try {
        const isAllowed = await checkPermissionsAndServices();

        if (!isAllowed) {
          return;
        }

        const cachedLocation = await applyCachedLocation();

        if (locationService.isLocationFresh(cachedLocation)) {
          return;
        }

        const gpsResolved = await applyFreshGpsLocation(
          cachedLocation ? cachedLocation.coords : null,
        );

        if (!cachedLocation && !gpsResolved) {
          showToast({
            type: 'error',
            message:
              '현재 위치를 찾을 수 없습니다.\n잠시 후 다시 시도해 주세요.',
          });
        }
      } catch (e) {
        logger.error(`Failed to locate user position: ${e}`);
        showToast({
          type: 'error',
          message: '현재 위치를 찾을 수 없습니다.\n잠시 후 다시 시도해 주세요.',
        });
      } finally {
        isLocatingRef.current = false;
      }
    })();
  }, [
    location,
    centerMapOn,
    checkPermissionsAndServices,
    applyCachedLocation,
    applyFreshGpsLocation,
    showToast,
  ]);

  // 위치 권한 거부/GPS 실패 시 기본 좌표 기준 폴백 조회로 지도 및 재검색 기능 보장
  const loadFallbackPharmacies = useCallback(async () => {
    await onLocationResolved({
      x: DEFAULT_MAP_LONGITUDE,
      y: DEFAULT_MAP_LATITUDE,
    });
  }, [onLocationResolved]);

  // 위치 기반 서비스 초기화 파이프라인 (평탄화된 메인 흐름)
  const initializeLocation = useCallback(async () => {
    try {
      // 1. 권한 검사
      const isAllowed = await checkPermissionsAndServices();

      if (!isAllowed) {
        await loadFallbackPharmacies();
        return;
      }

      // 2. 캐시된 위치 우선 적용
      const cachedLocation = await applyCachedLocation();

      // 3. 캐시가 5분 이내로 신선하면 GPS 추가 조회 없이 종료
      const isFresh = locationService.isLocationFresh(cachedLocation);

      if (isFresh) {
        return;
      }

      // 4. 최신 GPS 탐색
      const previousCoords = cachedLocation ? cachedLocation.coords : null;

      const gpsResolved = await applyFreshGpsLocation(previousCoords);

      // 캐시도 없고 GPS도 모두 실패한 경우 에러 안내 + 기본 좌표 폴백
      if (!cachedLocation && !gpsResolved) {
        showToast({
          type: 'error',
          message: '위치 확인에 실패했습니다.\n다시 시도해 주세요.',
        });
        await loadFallbackPharmacies();
      }
    } catch (e) {
      logger.error(`Failed to initialize location: ${e}`);

      showToast({
        type: 'error',
        message: '위치 확인에 실패했습니다.\n다시 시도해 주세요.',
      });
      await loadFallbackPharmacies();
    }
  }, [
    checkPermissionsAndServices,
    applyCachedLocation,
    applyFreshGpsLocation,
    loadFallbackPharmacies,
    showToast,
  ]);

  return {
    location,
    initialRegion,
    mapRef,
    handleLocate,
    handleMapReady,
    centerMapOn,
    focusMapOnCoordinate,
    syncViewportLatitudeDelta,
    syncViewportHeight,
    syncClusterListHeight,
    markProgrammaticMove,
    consumeProgrammaticMove,
    initializeLocation,
  };
};

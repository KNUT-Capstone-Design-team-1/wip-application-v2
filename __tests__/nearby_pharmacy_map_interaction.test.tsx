/// <reference types="jest" />
import React, { createRef } from 'react';
import fs from 'fs';
import os from 'os';
import path from 'path';
import {
  act,
  fireEvent,
  render,
  renderHook,
} from '@testing-library/react-native';
import {
  PATCH_MARKER,
  applyReactNativeMapsPatch,
} from '../scripts/patch_react_native_maps';
import PharmacyMap from '@features/nearby_pharmacy/components/organisms/PharmacyMap';
import PharmacyClusterMarker from '@features/nearby_pharmacy/components/atoms/PharmacyClusterMarker';
import { usePharmacyLocation } from '@features/nearby_pharmacy/hooks/use_pharmacy_location';
import { usePharmacySelection } from '@features/nearby_pharmacy/hooks/use_pharmacy_selection';
import { useClusterSelection } from '@features/nearby_pharmacy/hooks/use_cluster_selection';
import {
  DEFAULT_LATITUDE_DELTA,
  DEFAULT_LONGITUDE_DELTA,
  DEFAULT_MAP_LATITUDE,
  DEFAULT_MAP_LONGITUDE,
  DETAIL_LATITUDE_DELTA,
  FALLBACK_LATITUDE_DELTA,
  MAP_CAMERA_ANIMATE_DURATION_MS,
} from '@features/nearby_pharmacy/constants/map';
import { CLUSTER_LIST_MAX_HEIGHT } from '@features/nearby_pharmacy/constants/ui';
import { calculateOverlayCenterLatOffset } from '@features/nearby_pharmacy/utils/map_marker';
import { locationService } from '@features/nearby_pharmacy/services/location_service';
import { INearbyPharmacies } from '@services/database/types';

jest.mock('react-native-maps', () => {
  const ReactLib = jest.requireActual('react');
  const { View } = jest.requireActual('react-native');

  const MockMapView = ReactLib.forwardRef(
    ({ children, ...props }: any, ref: any) => (
      <View ref={ref} testID="mock-map-view" {...props}>
        {children}
      </View>
    ),
  );
  MockMapView.displayName = 'MockMapView';

  const MockMarker = ReactLib.forwardRef(
    ({ children, ...props }: any, ref: any) => (
      <View ref={ref} testID="mock-map-marker" {...props}>
        {children}
      </View>
    ),
  );
  MockMarker.displayName = 'MockMarker';

  return {
    __esModule: true,
    default: MockMapView,
    Marker: MockMarker,
  };
});

jest.mock('@features/nearby_pharmacy/hooks/use_pharmacy_toast', () => ({
  usePharmacyToast: () => ({ showToast: jest.fn() }),
}));

jest.mock('@features/nearby_pharmacy/services/location_service', () => ({
  locationService: {
    checkLocationAvailability: jest.fn(),
    getLastKnownLocation: jest.fn(),
    getCurrentPositionWithFallback: jest.fn(),
    isLocationFresh: jest.fn(),
  },
}));

jest.mock('@features/nearby_pharmacy/services/pharmacy_action_service', () => ({
  pharmacyActionService: {
    copyText: jest.fn(),
  },
}));

const mockIncreaseSubActionCount = jest.fn();
jest.mock('@store/app_track_store', () => ({
  useAppTrackStore: {
    getState: () => ({
      increaseSubActionCount: mockIncreaseSubActionCount,
    }),
  },
}));

const MOCK_PHARMACY: INearbyPharmacies = {
  id: 'pharmacy-1',
  name: '중앙 약국',
  address: '서울특별시 중구 세종대로 110',
  telephone: '02-1234-5678',
  openTime: '0900',
  closeTime: '1800',
  X: '126.978',
  Y: '37.5665',
};

const INVALID_COORD_PHARMACY: INearbyPharmacies = {
  ...MOCK_PHARMACY,
  id: 'pharmacy-invalid',
  X: 'invalid',
  Y: 'invalid',
};

describe('주변 약국 지도 인터랙션 개선', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('PharmacyMap은 moveOnMarkerPress={false}와 onMapReady 콜백을 MapView에 전달한다', () => {
    const mapRef = createRef<any>();
    const onMapReady = jest.fn();
    const { getByTestId } = render(
      <PharmacyMap
        mapRef={mapRef}
        initialRegion={{
          latitude: DEFAULT_MAP_LATITUDE,
          longitude: DEFAULT_MAP_LONGITUDE,
          latitudeDelta: DEFAULT_LATITUDE_DELTA,
          longitudeDelta: DEFAULT_LONGITUDE_DELTA,
        }}
        onMapReady={onMapReady}
        onRegionChangeComplete={jest.fn()}
        insets={{ top: 0, right: 0, bottom: 0, left: 0 }}
        clusters={[]}
        pharmaciesById={new Map()}
        onPharmacyPress={jest.fn()}
        onClusterPress={jest.fn()}
      />,
    );

    const mapView = getByTestId('mock-map-view');
    expect(mapView.props.moveOnMarkerPress).toBe(false);
    expect(mapView.props.onMapReady).toBe(onMapReady);
  });

  it('PharmacyClusterMarker는 터치 시 clusterId와 좌표를 함께 전달한다', () => {
    const onPress = jest.fn();
    const { getByTestId } = render(
      <PharmacyClusterMarker
        clusterId={42}
        latitude={37.5665}
        longitude={126.978}
        count={5}
        onPress={onPress}
      />,
    );

    const stopPropagation = jest.fn();
    fireEvent(getByTestId('mock-map-marker'), 'press', { stopPropagation });

    expect(stopPropagation).toHaveBeenCalledTimes(1);
    expect(onPress).toHaveBeenCalledWith(42, {
      latitude: 37.5665,
      longitude: 126.978,
    });
  });

  it('focusMapOnCoordinate는 개별 마커는 정중앙, 클러스터는 목록 높이의 절반만큼 위로 이동하고 programmatic move를 표시한다', () => {
    const { result } = renderHook(() => usePharmacyLocation(jest.fn()));
    const animateCamera = jest.fn();
    (result.current.mapRef as any).current = {
      animateCamera,
      animateToRegion: jest.fn(),
    };

    const viewportHeight = 800;
    act(() => {
      result.current.syncViewportHeight(viewportHeight);
      // 개별 마커: 선택 핀이 위로 길어지므로 오프셋 없이 정중앙 이동
      result.current.focusMapOnCoordinate({
        latitude: 37.5665,
        longitude: 126.978,
      });
    });

    expect(animateCamera).toHaveBeenCalledWith(
      {
        center: {
          latitude: 37.5665,
          longitude: 126.978,
        },
      },
      { duration: MAP_CAMERA_ANIMATE_DURATION_MS },
    );
    expect(result.current.consumeProgrammaticMove()).toBe(true);

    // 클러스터 마커: 초기 최대 목록 높이 절반 기준 오프셋 적용
    animateCamera.mockClear();
    act(() => {
      result.current.focusMapOnCoordinate(
        {
          latitude: 37.5665,
          longitude: 126.978,
        },
        { applyClusterOffset: true },
      );
    });

    expect(animateCamera).toHaveBeenCalledWith(
      {
        center: {
          latitude:
            37.5665 -
            calculateOverlayCenterLatOffset(
              FALLBACK_LATITUDE_DELTA,
              CLUSTER_LIST_MAX_HEIGHT,
              viewportHeight,
            ),
          longitude: 126.978,
        },
      },
      { duration: MAP_CAMERA_ANIMATE_DURATION_MS },
    );

    // 실제 측정된 클러스터 목록 높이와 뷰포트 델타 반영 검증
    animateCamera.mockClear();
    const zoomedDelta = 0.004;
    const measuredClusterHeight = 180;
    act(() => {
      result.current.syncViewportLatitudeDelta(zoomedDelta);
      result.current.syncClusterListHeight(measuredClusterHeight);
      result.current.focusMapOnCoordinate(
        {
          latitude: 37.5665,
          longitude: 126.978,
        },
        { applyClusterOffset: true },
      );
    });

    expect(animateCamera).toHaveBeenCalledWith(
      {
        center: {
          latitude:
            37.5665 -
            zoomedDelta * (measuredClusterHeight / 2 / viewportHeight),
          longitude: 126.978,
        },
      },
      { duration: MAP_CAMERA_ANIMATE_DURATION_MS },
    );

    // 비정상 좌표는 무시
    animateCamera.mockClear();
    act(() => {
      result.current.focusMapOnCoordinate({
        latitude: Number.NaN,
        longitude: 126.978,
      });
    });
    expect(animateCamera).not.toHaveBeenCalled();
  });

  it('타 지역 검색 후 확보된 현위치로 handleLocate 이동 시 programmatic 플래그를 해제해 재검색 버튼 노출을 허용한다', async () => {
    const mockedLocationService = locationService as jest.Mocked<
      typeof locationService
    >;
    const userLocation = {
      coords: {
        latitude: 37.5665,
        longitude: 126.978,
        altitude: null,
        accuracy: 10,
        altitudeAccuracy: null,
        heading: null,
        speed: null,
      },
      timestamp: Date.now(),
    };
    mockedLocationService.checkLocationAvailability.mockResolvedValue({
      success: true,
    });
    mockedLocationService.getLastKnownLocation.mockResolvedValue(
      userLocation as any,
    );
    mockedLocationService.isLocationFresh.mockReturnValue(true);

    const onLocationResolved = jest.fn().mockResolvedValue(undefined);
    const { result } = renderHook(() =>
      usePharmacyLocation(onLocationResolved),
    );
    const animateToRegion = jest.fn();
    const animateCamera = jest.fn();
    (result.current.mapRef as any).current = {
      animateToRegion,
      animateCamera,
    };

    // onMapReady 이전 초기 위치 조회 시에는 이동을 보류했다가 handleMapReady 시점에 실행되어야 함
    await act(async () => {
      await result.current.initializeLocation();
    });
    expect(animateToRegion).not.toHaveBeenCalled();
    expect(result.current.consumeProgrammaticMove()).toBe(false);

    act(() => {
      result.current.handleMapReady();
    });
    expect(animateToRegion).toHaveBeenCalledWith(
      {
        latitude: 37.5665,
        longitude: 126.978,
        latitudeDelta: DEFAULT_LATITUDE_DELTA,
        longitudeDelta: DEFAULT_LONGITUDE_DELTA,
      },
      MAP_CAMERA_ANIMATE_DURATION_MS,
    );
    expect(result.current.consumeProgrammaticMove()).toBe(true);

    // 직전에 마커 선택으로 programmatic move가 남아있더라도, handleLocate 호출 시 해제되어야 함
    act(() => {
      result.current.focusMapOnCoordinate({
        latitude: 37.57,
        longitude: 126.98,
      });
    });
    animateToRegion.mockClear();

    act(() => {
      result.current.handleLocate();
    });

    expect(animateToRegion).toHaveBeenCalledWith(
      {
        latitude: 37.5665,
        longitude: 126.978,
        latitudeDelta: DEFAULT_LATITUDE_DELTA,
        longitudeDelta: DEFAULT_LONGITUDE_DELTA,
      },
      MAP_CAMERA_ANIMATE_DURATION_MS,
    );
    expect(result.current.consumeProgrammaticMove()).toBe(false);
  });

  it('usePharmacySelection.handleMarkerPress는 약국 선택과 동시에 중앙 이동 콜백을 호출한다', () => {
    const mapRef = createRef<any>();
    mapRef.current = { animateToRegion: jest.fn(), animateCamera: jest.fn() };
    const onProgrammaticMove = jest.fn();
    const onFocusCoordinate = jest.fn();

    const { result } = renderHook(() =>
      usePharmacySelection(mapRef, onProgrammaticMove, onFocusCoordinate),
    );

    act(() => {
      result.current.handleMarkerPress(MOCK_PHARMACY);
    });

    expect(result.current.selectedPharmacy).toEqual(MOCK_PHARMACY);
    expect(onFocusCoordinate).toHaveBeenCalledWith({
      latitude: 37.5665,
      longitude: 126.978,
    });
    expect(mockIncreaseSubActionCount).toHaveBeenCalledWith('nearby_pharmacy');

    // 비정상 좌표 약국은 선택만 수행하고 이동 콜백 미호출
    onFocusCoordinate.mockClear();
    act(() => {
      result.current.handleMarkerPress(INVALID_COORD_PHARMACY);
    });
    expect(result.current.selectedPharmacy).toEqual(INVALID_COORD_PHARMACY);
    expect(onFocusCoordinate).not.toHaveBeenCalled();

    // 클러스터 목록 내 약국 선택 시 추가 오프셋 없이 좌표 정중앙으로 상세 줌 이동 검증
    act(() => {
      result.current.handleClusterPharmacySelect(MOCK_PHARMACY);
    });
    expect(onProgrammaticMove).toHaveBeenCalledWith(400);
    expect(mapRef.current.animateToRegion).toHaveBeenCalledWith(
      expect.objectContaining({
        latitude: 37.5665,
        longitude: 126.978,
        latitudeDelta: DETAIL_LATITUDE_DELTA,
      }),
      400,
    );
  });

  it('useClusterSelection.handleClusterPress는 클러스터 목록을 열고 현재 줌 유지 중앙 이동을 호출한다', () => {
    const openClusterList = jest.fn();
    const onFocusCoordinate = jest.fn();

    const { result } = renderHook(() =>
      useClusterSelection({
        pharmacies: [MOCK_PHARMACY],
        getClusterPharmacyIds: (id) => (id === 1 ? [MOCK_PHARMACY.id] : []),
        openClusterList,
        onFocusCoordinate,
      }),
    );

    const clusterCoord = { latitude: 37.567, longitude: 126.979 };
    act(() => {
      result.current.handleClusterPress(1, clusterCoord);
    });

    expect(openClusterList).toHaveBeenCalledWith([MOCK_PHARMACY]);
    expect(onFocusCoordinate).toHaveBeenCalledWith(clusterCoord, {
      applyClusterOffset: true,
    });

    // 빈 클러스터는 목록도 이동도 실행하지 않음
    openClusterList.mockClear();
    onFocusCoordinate.mockClear();
    act(() => {
      result.current.handleClusterPress(999, clusterCoord);
    });
    expect(openClusterList).not.toHaveBeenCalled();
    expect(onFocusCoordinate).not.toHaveBeenCalled();
  });

  it('patch_react_native_maps 스크립트는 iOS/Android 패치를 멱등적으로 적용하고 앵커 불일치 시 예외를 던진다', () => {
    const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'rn-maps-patch-'));
    try {
      const iosPath = path.join(
        tmpRoot,
        'node_modules/react-native-maps/ios/AirMaps/AIRMap.mm',
      );
      const androidPath = path.join(
        tmpRoot,
        'node_modules/react-native-maps/android/src/main/java/com/rnmaps/maps/MapView.java',
      );

      fs.mkdirSync(path.dirname(iosPath), { recursive: true });
      fs.mkdirSync(path.dirname(androidPath), { recursive: true });

      fs.writeFileSync(
        iosPath,
        [
          '- (void)updateScrollEnabled;',
          '- (void)updateZoomEnabled;',
          '',
          '@end',
          '@implementation AIRMap {',
          '    NSMutableArray<UIView *> *_reactSubviews;',
          '}',
          '        _pointsOfInterestFilter = @[];',
          '        [self listenToMemoryWarnings];',
          '- (BOOL)gestureRecognizer:(UIGestureRecognizer *)gestureRecognizer shouldReceiveTouch:(UITouch *)touch {',
          '    if ([touch.view isDescendantOfView:self.calloutView])',
          '        return NO;',
          '    else',
          '        return [super gestureRecognizer:gestureRecognizer shouldReceiveTouch:touch];',
          '}',
          '- (void)layoutSubviews {',
          '    [super layoutSubviews];',
          '    [self cacheViewIfNeeded];',
          '}',
        ].join('\n'),
        'utf8',
      );

      fs.writeFileSync(
        androidPath,
        [
          '    private final GestureDetector gestureDetector;',
          '    @Override',
          '    public boolean dispatchTouchEvent(MotionEvent ev) {',
          '        gestureDetector.onTouchEvent(ev);',
          '',
          '        int X = (int) ev.getX();',
          '        int Y = (int) ev.getY();',
          '        if (map != null) {',
          '            tapLocation = map.getProjection().fromScreenLocation(new Point(X, Y));',
          '        }',
          '',
          '        int action = ev.getActionMasked();',
          '',
          '        switch (action) {',
          '            case (MotionEvent.ACTION_DOWN):',
          '                safeRequestDisallowInterceptTouchEvent(',
          '                        map != null && map.getUiSettings().isScrollGesturesEnabled());',
          '                break;',
          '            case (MotionEvent.ACTION_UP):',
          '                // Clear this regardless, since isScrollGesturesEnabled() may have been updated',
          '                safeRequestDisallowInterceptTouchEvent(false);',
          '                break;',
          '        }',
          '        super.dispatchTouchEvent(ev);',
          '        return true;',
          '    }',
        ].join('\n'),
        'utf8',
      );

      const first = applyReactNativeMapsPatch(tmpRoot);
      expect(first.ios.status).toBe('patched');
      expect(first.android.status).toBe('patched');
      expect(fs.readFileSync(iosPath, 'utf8')).toContain(PATCH_MARKER);
      expect(fs.readFileSync(androidPath, 'utf8')).toContain(PATCH_MARKER);

      const second = applyReactNativeMapsPatch(tmpRoot);
      expect(second.ios.status).toBe('already-patched');
      expect(second.android.status).toBe('already-patched');

      // 앵커가 깨진 파일에서는 명시적으로 실패
      fs.writeFileSync(iosPath, 'unexpected content', 'utf8');
      expect(() => applyReactNativeMapsPatch(tmpRoot)).toThrow(
        /Anchor not found/,
      );
    } finally {
      fs.rmSync(tmpRoot, { recursive: true, force: true });
    }
  });
});

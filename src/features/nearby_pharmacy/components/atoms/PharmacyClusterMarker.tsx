import React, {
  memo,
  useState,
  useEffect,
  useRef,
  useMemo,
  useCallback,
} from 'react';
import { View, Text } from 'react-native';
import { Marker, MapMarker, MarkerPressEvent } from 'react-native-maps';
import { styles } from '@features/nearby_pharmacy/styles/PharmacyClusterMarker';
import { IPharmacyClusterMarkerProps } from '@features/nearby_pharmacy/types/pharmacy_map_type';
import {
  MARKER_ANCHOR_UNSELECTED,
  MARKER_CENTER_OFFSET,
  MARKER_Z_INDEX_CLUSTER,
} from '@features/nearby_pharmacy/constants/map';

const CLUSTER_READY_FALLBACK_MS = 100;

// 클러스터 마커 컴포넌트
const PharmacyClusterMarker = ({
  clusterId,
  latitude,
  longitude,
  count,
  onPress,
}: IPharmacyClusterMarkerProps) => {
  const markerRef = useRef<MapMarker>(null);
  const frameIdRef = useRef<number | null>(null);
  const fallbackTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const hasLaidOutRef = useRef(false);
  // Fabric addToMap 직후 자식 뷰가 붙기 전 1프레임 기본 빨간 핀 노출을 opacity=0으로 차단
  const [isReady, setIsReady] = useState(false);
  const [tracksViewChanges, setTracksViewChanges] = useState(true);
  const [prevCount, setPrevCount] = useState(count);

  if (count !== prevCount) {
    setPrevCount(count);
    setTracksViewChanges(true);
  }

  const coordinate = useMemo(
    () => ({ latitude, longitude }),
    [latitude, longitude],
  );

  const clearFallbackTimer = useCallback(() => {
    if (fallbackTimerRef.current !== null) {
      clearTimeout(fallbackTimerRef.current);
      fallbackTimerRef.current = null;
    }
  }, []);

  // 레이아웃/숫자 갱신 직후 1프레임 내 비트맵 캡처를 종료해 250ms 반복 래스터화 방지(F-11)
  const scheduleStopTracking = useCallback(() => {
    if (frameIdRef.current !== null) {
      cancelAnimationFrame(frameIdRef.current);
    }

    frameIdRef.current = requestAnimationFrame(() => {
      frameIdRef.current = null;
      setIsReady(true);
      setTracksViewChanges(false);
    });
  }, []);

  const handleLayout = useCallback(() => {
    hasLaidOutRef.current = true;
    clearFallbackTimer();
    scheduleStopTracking();
  }, [clearFallbackTimer, scheduleStopTracking]);

  // onLayout이 누락되는 예외 상황에서도 영구 투명 고착을 방지하는 100ms 안전 fallback
  useEffect(() => {
    fallbackTimerRef.current = setTimeout(() => {
      fallbackTimerRef.current = null;
      if (!hasLaidOutRef.current) {
        hasLaidOutRef.current = true;
        setIsReady(true);
        setTracksViewChanges(false);
      }
    }, CLUSTER_READY_FALLBACK_MS);

    return () => {
      clearFallbackTimer();
      if (frameIdRef.current !== null) {
        cancelAnimationFrame(frameIdRef.current);
      }
    };
  }, [clearFallbackTimer]);

  // 이미 마운트된 클러스터의 count만 바뀐 경우 1회 redraw 후 즉시 추적 종료
  useEffect(() => {
    if (hasLaidOutRef.current) {
      markerRef.current?.redraw();
      scheduleStopTracking();
    }
  }, [count, scheduleStopTracking]);

  const handlePress = useCallback(
    (e: MarkerPressEvent) => {
      e?.stopPropagation?.();
      onPress(clusterId, coordinate);
    },
    [onPress, clusterId, coordinate],
  );

  return (
    <Marker
      ref={markerRef}
      coordinate={coordinate}
      stopPropagation={true}
      onPress={handlePress}
      anchor={MARKER_ANCHOR_UNSELECTED}
      centerOffset={MARKER_CENTER_OFFSET}
      tracksViewChanges={tracksViewChanges}
      opacity={isReady ? 1 : 0}
      zIndex={MARKER_Z_INDEX_CLUSTER}
    >
      <View
        collapsable={false}
        onLayout={handleLayout}
        style={styles.markerWrapper}
      >
        <Text style={styles.clusterCount}>{count}</Text>
      </View>
    </Marker>
  );
};

export default memo(PharmacyClusterMarker);

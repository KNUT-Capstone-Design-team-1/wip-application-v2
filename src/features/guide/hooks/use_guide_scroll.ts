import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useSyncExternalStore,
} from 'react';
import type {
  NativeSyntheticEvent,
  NativeScrollEvent,
  ScrollViewInstance,
} from 'react-native';
import {
  setScrollController,
  clearScrollController,
} from '../store/guide_scroll_registry';
import { getSnapshot, subscribe } from '../store/guide_tour_store';

const getIsTourActive = () => getSnapshot().activeTour !== null;

/**
 * 투어가 스크롤 영역 안의 off-screen 타겟을 화면으로 끌어오도록
 * 현재 화면의 ScrollView 를 등록하는 훅.
 *
 * - 가이드 비활성 시 60Hz `onScroll` JS 이벤트를 붙이지 않고 스크롤 종료 시점에만 오프셋을 동기화한다.
 * - 가이드 활성 시에만 `onScroll` + `scrollEventThrottle: 16`을 연결한다.
 */
export function useGuideScroll() {
  const ref = useRef<ScrollViewInstance>(null);
  const offsetY = useRef(0);
  const isTourActive = useSyncExternalStore(
    subscribe,
    getIsTourActive,
    getIsTourActive,
  );

  const syncScrollOffset = useCallback(
    (e: NativeSyntheticEvent<NativeScrollEvent>) => {
      offsetY.current = e.nativeEvent.contentOffset.y;
    },
    [],
  );

  useEffect(() => {
    const controller = {
      scrollTo: (y: number) =>
        ref.current?.scrollTo({ y: Math.max(0, y), animated: true }),
      getOffsetY: () => offsetY.current,
    };
    setScrollController(controller);
    return () => clearScrollController(controller);
  }, []);

  return useMemo(
    () => ({
      ref,
      onScroll: isTourActive ? syncScrollOffset : undefined,
      scrollEventThrottle: isTourActive ? 16 : undefined,
      onScrollEndDrag: syncScrollOffset,
      onMomentumScrollEnd: syncScrollOffset,
    }),
    [isTourActive, syncScrollOffset],
  );
}

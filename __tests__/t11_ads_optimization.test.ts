import { Platform } from 'react-native';
import { AdEventType } from 'react-native-google-mobile-ads';
import { interstitialService } from '../src/features/ads/services/interstitial_service';
import { SearchResultAdManager } from '../src/features/ads/services/searchResultAdManager';
import {
  initAdMob,
  isAdMobInitialized,
} from '../src/features/ads/utils/config';

const mockSetRequestConfiguration = jest.fn().mockResolvedValue(undefined);
const mockInitialize = jest.fn().mockResolvedValue([]);
const mockCreateInterstitial = jest.fn();
const mockCreateNativeAd = jest.fn();

jest.mock('react-native-google-mobile-ads', () => ({
  __esModule: true,
  default: () => ({
    setRequestConfiguration: mockSetRequestConfiguration,
    initialize: mockInitialize,
  }),
  MaxAdContentRating: { T: 'T' },
  AdEventType: {
    LOADED: 'loaded',
    OPENED: 'opened',
    ERROR: 'error',
    CLOSED: 'closed',
  },
  InterstitialAd: {
    createForAdRequest: (...args: unknown[]) => mockCreateInterstitial(...args),
  },
  NativeAd: {
    createForAdRequest: (...args: unknown[]) => mockCreateNativeAd(...args),
  },
}));

jest.mock('@features/ads/constants/ad_units', () => ({
  AD_UNITS: {
    INTERSTITIAL: 'test-interstitial-id',
    NATIVE: 'test-native-id',
    BANNER: 'test-banner-id',
  },
}));

jest.mock('@store/app_track_store', () => ({
  useAppTrackStore: {
    getState: () => ({
      coreActionCounts: { image_search: 2 },
    }),
  },
}));

jest.mock('@utils/logger', () => ({
  __esModule: true,
  default: {
    info: jest.fn(),
    warn: jest.fn(),
    error: jest.fn(),
  },
}));

type EventHandlers = Record<string, (payload?: unknown) => void>;

const createMockInterstitialInstance = () => {
  const handlers: EventHandlers = {};
  const unsubs: jest.Mock[] = [];

  const instance = {
    addAdEventListener: jest.fn(
      (event: string, cb: (payload?: unknown) => void) => {
        handlers[event] = cb;
        const unsub = jest.fn();
        unsubs.push(unsub);
        return unsub;
      },
    ),
    load: jest.fn(),
    show: jest.fn().mockResolvedValue(undefined),
  };

  return { instance, handlers, unsubs };
};

describe('T-11: interstitialService 리스너 해제 · 백오프 · SE-14 플랫폼 분기', () => {
  const originalOS = Platform.OS;
  const originalDev = (global as { __DEV__?: boolean }).__DEV__;

  beforeEach(() => {
    jest.useFakeTimers();
    interstitialService.destroy();
    jest.clearAllMocks();
  });

  afterEach(() => {
    interstitialService.destroy();
    (Platform as { OS: string }).OS = originalOS;
    (global as { __DEV__?: boolean }).__DEV__ = originalDev;
    jest.useRealTimers();
  });

  it('새 광고 생성 시 이전 인스턴스의 모든 이벤트 리스너를 해제한다', () => {
    const first = createMockInterstitialInstance();
    const second = createMockInterstitialInstance();

    mockCreateInterstitial
      .mockReturnValueOnce(first.instance)
      .mockReturnValueOnce(second.instance);

    interstitialService.init();
    expect(first.unsubs).toHaveLength(3);

    interstitialService.reload();
    first.unsubs.forEach((unsub) => {
      expect(unsub).toHaveBeenCalledTimes(1);
    });
    expect(mockCreateInterstitial).toHaveBeenCalledTimes(2);
  });

  it('SE-14: Android는 광고 닫힘 시 0ms 즉시 콜백을 실행하고 iOS는 150ms 지연 후 실행한다', async () => {
    // 1) Android: 0ms 즉시 실행
    (Platform as { OS: string }).OS = 'android';
    const androidFirst = createMockInterstitialInstance();
    const androidNext = createMockInterstitialInstance();
    mockCreateInterstitial
      .mockReturnValueOnce(androidFirst.instance)
      .mockReturnValueOnce(androidNext.instance);

    interstitialService.init();
    androidFirst.handlers[AdEventType.LOADED]();

    const androidOnClose = jest.fn();
    await interstitialService.show('DEFAULT', androidOnClose);
    androidFirst.handlers[AdEventType.CLOSED]();
    expect(androidOnClose).toHaveBeenCalledTimes(1);

    // 2) iOS: 150ms 지연 유지
    interstitialService.destroy();
    (Platform as { OS: string }).OS = 'ios';
    const iosFirst = createMockInterstitialInstance();
    const iosNext = createMockInterstitialInstance();
    mockCreateInterstitial
      .mockReturnValueOnce(iosFirst.instance)
      .mockReturnValueOnce(iosNext.instance);

    interstitialService.init();
    iosFirst.handlers[AdEventType.LOADED]();

    const iosOnClose = jest.fn();
    await interstitialService.show('DEFAULT', iosOnClose);
    iosFirst.handlers[AdEventType.CLOSED]();

    expect(iosOnClose).not.toHaveBeenCalled();
    jest.advanceTimersByTime(149);
    expect(iosOnClose).not.toHaveBeenCalled();
    jest.advanceTimersByTime(1);
    expect(iosOnClose).toHaveBeenCalledTimes(1);
  });

  it('에러 발생 시 지수 백오프로 최대 3회까지만 재시도하고 영구 재귀를 중단한다', () => {
    (global as { __DEV__?: boolean }).__DEV__ = false;

    const mocks = Array.from({ length: 5 }, () =>
      createMockInterstitialInstance(),
    );
    mocks.forEach((m) =>
      mockCreateInterstitial.mockReturnValueOnce(m.instance),
    );

    interstitialService.init();
    expect(mockCreateInterstitial).toHaveBeenCalledTimes(1);

    // 1차 실패 -> 10초 후 재시도 (총 2회)
    mocks[0].handlers[AdEventType.ERROR](new Error('no-fill'));
    jest.advanceTimersByTime(10_000);
    expect(mockCreateInterstitial).toHaveBeenCalledTimes(2);

    // 2차 실패 -> 20초 후 재시도 (총 3회)
    mocks[1].handlers[AdEventType.ERROR](new Error('no-fill'));
    jest.advanceTimersByTime(20_000);
    expect(mockCreateInterstitial).toHaveBeenCalledTimes(3);

    // 3차 실패 -> 40초 후 재시도 (총 4회 = 초기 1 + 재시도 3)
    mocks[2].handlers[AdEventType.ERROR](new Error('no-fill'));
    jest.advanceTimersByTime(40_000);
    expect(mockCreateInterstitial).toHaveBeenCalledTimes(4);

    // 4차 실패 -> 상한 초과로 추가 재시도 없음
    mocks[3].handlers[AdEventType.ERROR](new Error('no-fill'));
    jest.advanceTimersByTime(120_000);
    expect(mockCreateInterstitial).toHaveBeenCalledTimes(4);
  });
});

describe('T-11: SearchResultAdManager LRU 상한 및 지연 프리로드', () => {
  beforeEach(() => {
    jest.useFakeTimers();
    jest.clearAllMocks();
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it('LRU 상한 초과 시 가장 오래 미사용된 슬롯의 광고만 destroy하고 최근 조회 슬롯은 유지한다', async () => {
    const ad1 = { id: 1, destroy: jest.fn() };
    const ad2 = { id: 2, destroy: jest.fn() };
    const ad3 = { id: 3, destroy: jest.fn() };
    const ad4 = { id: 4, destroy: jest.fn() };

    mockCreateNativeAd
      .mockResolvedValueOnce(ad1)
      .mockResolvedValueOnce(ad2)
      .mockResolvedValueOnce(ad3)
      .mockResolvedValueOnce(ad4);

    const manager = new SearchResultAdManager(2, 300);

    await manager.getOrBindAd('slot-1');
    await manager.getOrBindAd('slot-2');
    // slot-1을 다시 조회해 LRU 최근 사용으로 갱신
    expect(manager.getSlotAd('slot-1')).toBe(ad1);

    // slot-3 바인딩 시 가장 오래된 slot-2가 퇴출되어야 한다.
    await manager.getOrBindAd('slot-3');

    expect(ad2.destroy).toHaveBeenCalledTimes(1);
    expect(ad1.destroy).not.toHaveBeenCalled();
    expect(manager.getSlotAd('slot-2')).toBeNull();
    expect(manager.getSlotAd('slot-1')).toBe(ad1);
    expect(manager.getSlotAd('slot-3')).toBe(ad3);

    manager.destroyAll();
  });

  it('getOrBindAd 직후 프리로드를 지연 예약하고 resetForNewSearch 시 예약된 프리로드를 취소한다', async () => {
    const ad1 = { id: 1, destroy: jest.fn() };
    mockCreateNativeAd.mockResolvedValueOnce(ad1);

    const manager = new SearchResultAdManager(6, 300);
    await manager.getOrBindAd('slot-1');

    // 바인딩 직후에는 아직 다음 슬롯 프리로드가 발화하지 않아야 한다 (1회만 호출)
    expect(mockCreateNativeAd).toHaveBeenCalledTimes(1);

    // 지연 시간 전 새 검색 리셋 시 예약된 프리로드가 취소된다.
    manager.resetForNewSearch();
    jest.advanceTimersByTime(500);
    expect(mockCreateNativeAd).toHaveBeenCalledTimes(1);
  });
});

describe('T-11: initAdMob 멱등 초기화 및 준비 상태 알림', () => {
  it('동시 호출 시 mobileAds().initialize()를 1회만 실행하고 isAdMobInitialized를 true로 전환한다', async () => {
    const first = createMockInterstitialInstance();
    mockCreateInterstitial.mockReturnValue(first.instance);

    expect(isAdMobInitialized()).toBe(false);

    await Promise.all([initAdMob(), initAdMob()]);

    expect(mockInitialize).toHaveBeenCalledTimes(1);
    expect(isAdMobInitialized()).toBe(true);
    interstitialService.destroy();
  });
});

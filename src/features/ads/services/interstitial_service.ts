import { Platform } from 'react-native';
import { InterstitialAd, AdEventType } from 'react-native-google-mobile-ads';
import { AD_UNITS } from '../constants/ad_units';
import logger from '@utils/logger';
import { ADS_KEYWORDS } from '../constants/keyword';
import { useAppTrackStore } from '@store/app_track_store';

export type AdType = 'IMAGE_SEARCH' | 'DEFAULT';

const IOS_DISMISS_DELAY_MS = 150;
const MAX_RETRY_COUNT = 3;
const BASE_RETRY_DELAY_MS = 10_000;
const DEV_RETRY_DELAY_MS = 3_600_000;

let ad: InterstitialAd | null = null;
let adUnsubscribers: (() => void)[] = [];
let loaded = false;
let isShowing = false;
let retryCount = 0;
let closeListeners: (() => void)[] = [];
let preShowTimeoutTimer: ReturnType<typeof setTimeout> | null = null;
let retryTimer: ReturnType<typeof setTimeout> | null = null;

const clearRetryTimer = () => {
  if (retryTimer) {
    clearTimeout(retryTimer);
    retryTimer = null;
  }
};

// 이전 InterstitialAd 인스턴스의 이벤트 리스너를 모두 해제해 네이티브 리스너 누수를 방지한다.
const cleanupAd = () => {
  clearRetryTimer();
  const unsubs = adUnsubscribers;
  adUnsubscribers = [];
  unsubs.forEach((unsubscribe) => {
    try {
      unsubscribe();
    } catch {
      // ignore
    }
  });
  ad = null;
};

const flushCloseListeners = () => {
  if (preShowTimeoutTimer) {
    clearTimeout(preShowTimeoutTimer);
    preShowTimeoutTimer = null;
  }
  const listeners = [...closeListeners];
  closeListeners = [];

  if (listeners.length === 0) {
    return;
  }

  const runListeners = () => {
    listeners.forEach((listener) => {
      try {
        listener();
      } catch (err) {
        logger.error(`Error in ad close listener: ${err}`);
      }
    });
  };

  // SE-14 대응: iOS UIKit 모달 닫힘 애니메이션 충돌 방지를 위해 iOS만 150ms 유지, Android는 0ms 즉시 실행
  if (Platform.OS === 'ios') {
    setTimeout(runListeners, IOS_DISMISS_DELAY_MS);
  } else {
    runListeners();
  }
};

const createAndLoadAd = () => {
  if (!AD_UNITS.INTERSTITIAL) return;

  cleanupAd();
  loaded = false;

  const nextAd = InterstitialAd.createForAdRequest(AD_UNITS.INTERSTITIAL, {
    keywords: ADS_KEYWORDS,
    requestNonPersonalizedAdsOnly: true,
  });
  ad = nextAd;

  const unsubLoaded = nextAd.addAdEventListener(AdEventType.LOADED, () => {
    if (ad !== nextAd) return;
    loaded = true;
    retryCount = 0;
  });

  const unsubError = nextAd.addAdEventListener(AdEventType.ERROR, (error) => {
    if (ad !== nextAd) return;
    logger.error(`Interstitial Ad Error: ${error}`);
    loaded = false;
    isShowing = false;

    // 에러 발생 시 대기 중인 리스너 실행하여 블로킹 해제
    flushCloseListeners();

    // 오프라인/No-Fill 상태에서 영구 재귀 요청을 막기 위해 최대 재시도 횟수 + 지수 백오프 적용
    if (retryCount >= MAX_RETRY_COUNT) {
      return;
    }

    const retryDelay = __DEV__
      ? DEV_RETRY_DELAY_MS
      : BASE_RETRY_DELAY_MS * Math.pow(2, retryCount);
    retryCount += 1;

    clearRetryTimer();
    retryTimer = setTimeout(() => {
      retryTimer = null;
      createAndLoadAd();
    }, retryDelay);
  });

  const unsubClosed = nextAd.addAdEventListener(AdEventType.CLOSED, () => {
    if (ad !== nextAd) return;
    loaded = false;
    isShowing = false;
    retryCount = 0;

    // 닫힘 이벤트 수신 시 리스너 실행 (iOS 150ms / Android 0ms)
    flushCloseListeners();

    // 닫힌 후 새 인스턴스로 다음 광고 미리 로드
    createAndLoadAd();
  });

  adUnsubscribers = [unsubLoaded, unsubError, unsubClosed];
  nextAd.load();
};

const shouldShowAdForType = (type: AdType): boolean => {
  const { image_search: imageSearchCount } =
    useAppTrackStore.getState().coreActionCounts;

  switch (type) {
    case 'IMAGE_SEARCH':
      return imageSearchCount % 2 === 0;

    default:
      return true;
  }
};

export const interstitialService = {
  init(): void {
    retryCount = 0;
    createAndLoadAd();
  },

  load(): void {
    if (!loaded && !isShowing) {
      retryCount = 0;
      createAndLoadAd();
    }
  },

  reload(): void {
    retryCount = 0;
    createAndLoadAd();
  },

  isLoaded(): boolean {
    return loaded;
  },

  destroy(): void {
    if (preShowTimeoutTimer) {
      clearTimeout(preShowTimeoutTimer);
      preShowTimeoutTimer = null;
    }
    cleanupAd();
    loaded = false;
    isShowing = false;
    retryCount = 0;
    closeListeners = [];
  },

  /**
   * 광고 표시. 표시 불가 또는 예외 발생 시 즉시 콜백을 실행해 앱 흐름 유지
   * @param type 광고 타입 (횟수 체크용)
   * @param onClose 광고 닫힘(또는 표시 불가) 시 실행할 콜백
   */
  async show(type: AdType = 'DEFAULT', onClose?: () => void): Promise<void> {
    if (!shouldShowAdForType(type)) {
      onClose?.();
      return;
    }

    if (!loaded || !ad || isShowing) {
      logger.warn('Interstitial Ad is not loaded or already showing.');
      onClose?.();
      // 이전 재시도 상한 소진으로 대기 중이었다면 다음 진입 시 로드를 1회 복구 시도한다.
      if (!loaded && !isShowing && !retryTimer) {
        retryCount = 0;
        createAndLoadAd();
      }
      return;
    }

    if (onClose) {
      closeListeners.push(onClose);
    }

    isShowing = true;

    // 2.5초 표출 시도 타임아웃: 네이티브 뷰가 뜨지 않을 때만 동작 (AdMob 정책 준수)
    preShowTimeoutTimer = setTimeout(() => {
      logger.warn(
        'Interstitial Ad pre-show timeout expired. Skipping ad display.',
      );
      isShowing = false;
      loaded = false;
      flushCloseListeners();
      retryCount = 0;
      createAndLoadAd();
    }, 2500);

    try {
      await ad.show();
      // 광고 표출 성공 시 즉시 타임아웃 해제 (AdMob 정책 준수: 유저가 보고 있는 동안 강제 닫기 방지)
      if (preShowTimeoutTimer) {
        clearTimeout(preShowTimeoutTimer);
        preShowTimeoutTimer = null;
      }
    } catch (error) {
      logger.error(`Failed to show Interstitial Ad: ${error}`);
      isShowing = false;
      loaded = false;
      flushCloseListeners();
      retryCount = 0;
      createAndLoadAd();
    }
  },
};

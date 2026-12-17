import { useSyncExternalStore } from 'react';
import mobileAds, { MaxAdContentRating } from 'react-native-google-mobile-ads';
import { interstitialService } from '@features/ads/services/interstitial_service';
import logger from '@utils/logger';

let isInitialized = false;
let initPromise: Promise<void> | null = null;
const listeners = new Set<() => void>();

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};

const getSnapshot = () => isInitialized;

const notifyInitialized = () => {
  if (isInitialized) return;
  isInitialized = true;
  listeners.forEach((listener) => listener());
};

export const isAdMobInitialized = (): boolean => isInitialized;

// 공식 useNativeAd의 autoLoad 게이트 등에 연결해 SDK 초기화 전 조기 광고 요청을 방지한다.
export const useAdMobInitialized = (): boolean =>
  useSyncExternalStore(subscribe, getSnapshot, getSnapshot);

// Mobile Ads SDK 설정 및 초기화 (프로세스당 1회 멱등 실행)
export const initAdMob = async (): Promise<void> => {
  if (isInitialized) {
    return;
  }

  if (initPromise) {
    return initPromise;
  }

  initPromise = (async () => {
    try {
      // 아웃바운드 설정
      await mobileAds().setRequestConfiguration({
        // 표시광고 등급설정
        maxAdContentRating: MaxAdContentRating.T,
        // 아동 대상 설정
        tagForChildDirectedTreatment: false,
        // 연령 미달 설정
        tagForUnderAgeOfConsent: false,
        // 테스트 광고 대상 기기 설정
        testDeviceIdentifiers: ['EMULATOR'],
      });

      if (__DEV__) {
        console.log('AdMob Config Success');
      }

      // google admob 초기화 (사전 실행 필수)
      await mobileAds().initialize();
      notifyInitialized();

      // interstitial 광고 객체 초기화 (광고 요청 대기)
      interstitialService.init();
    } catch (e) {
      initPromise = null;
      logger.error(`admob config fail : ${e}`);
    }
  })();

  return initPromise;
};

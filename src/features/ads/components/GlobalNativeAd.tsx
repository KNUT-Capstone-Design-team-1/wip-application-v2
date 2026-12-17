import React, { memo, useCallback, useRef, useEffect } from 'react';
import { View, Image, Platform } from 'react-native';
import { useFocusEffect } from 'expo-router';
import {
  NativeAdView,
  BannerAdSize,
  NativeAsset,
  NativeAssetType,
  NativeAdRequestOptions,
  useNativeAd,
} from 'react-native-google-mobile-ads';
import { NativeAdSkeleton } from './NativeAdSkeleton';
import { GlobalBannerAd } from './GlobalBannerAd';
import { AD_UNITS } from '../constants/ad_units';
import { ADS_KEYWORDS } from '../constants/keyword';
import { useAdMobInitialized } from '../utils/config';
import { styles } from '@features/ads/styles/components/GlobalNativeAd';
import { BaseText } from '@components/common/BaseText';
import { px } from '@utils/responsive';
import { Star } from 'lucide-react-native';
import { COLOR } from '@constants/color';

// AdMob 공식 네이티브 광고 유효 기간 (60분)
const AD_TTL_MS = 60 * 60 * 1000;

// 공식 useNativeAd 내부 useDeepCompareEffect / signature 안정화를 위해 모듈 상수로 고정
const NATIVE_AD_REQUEST_OPTIONS: NativeAdRequestOptions = {
  keywords: ADS_KEYWORDS,
  requestNonPersonalizedAdsOnly: true,
};

interface GlobalNativeAdProps {
  banner?: boolean;
  useFocusLifecycle?: boolean;
}

const GlobalNativeAdComponent = ({
  banner = false,
  useFocusLifecycle = false,
}: GlobalNativeAdProps) => {
  const isAdMobReady = useAdMobInitialized();
  // 공식 useNativeAd는 adUnitId === null일 때만 요청을 생략하므로 web/빈 문자열을 null로 정규화한다.
  const adUnitId =
    Platform.OS === 'web' || !AD_UNITS.NATIVE ? null : AD_UNITS.NATIVE;

  const { nativeAd, status, retry } = useNativeAd({
    adUnitId,
    requestOptions: NATIVE_AD_REQUEST_OPTIONS,
    autoLoad: isAdMobReady,
  });
  const adHeight = px(90, 100);
  const lastLoadedTimeRef = useRef<number>(0);

  const isLoaded = status === 'loaded';
  const isError = status === 'error' || status === 'no-fill';
  const isErrorRef = useRef(isError);

  // isError를 ref로 격리해 오프라인 상태에서 useFocusEffect 무한 재시도 루프를 차단한다.
  useEffect(() => {
    isErrorRef.current = isError;
  }, [isError]);

  // 광고 로드 완료 시점 기록
  useEffect(() => {
    if (isLoaded) {
      lastLoadedTimeRef.current = Date.now();
    }
  }, [isLoaded]);

  // 바텀 탭 등 화면 복귀 시 60분 만료 여부 및 이전 실패 상태만 체크하여 갱신
  useFocusEffect(
    useCallback(() => {
      if (!useFocusLifecycle || !isAdMobReady || !adUnitId) return;

      const now = Date.now();
      const hasLoadedBefore = lastLoadedTimeRef.current > 0;
      const isExpired =
        hasLoadedBefore && now - lastLoadedTimeRef.current >= AD_TTL_MS;

      // 60분이 지난 만료된 광고이거나 로드 실패 상태인 경우에만 재요청
      if (isExpired || isErrorRef.current) {
        lastLoadedTimeRef.current = now;
        retry();
      }
    }, [useFocusLifecycle, isAdMobReady, adUnitId, retry]),
  );

  if (!adUnitId) {
    return null;
  }

  // 네이티브 광고 로드 실패(No-Fill 또는 에러) 시 일반 배너 광고로 Fallback (상세 화면만 적용)
  if (isError) {
    if (!banner) {
      return null;
    }
    return (
      <View
        style={[
          styles.container,
          {
            height: adHeight,
            justifyContent: 'center',
            alignItems: 'center',
          },
        ]}
      >
        <GlobalBannerAd size={BannerAdSize.ANCHORED_ADAPTIVE_BANNER} />
      </View>
    );
  }

  // 첫 로드 전이거나 광고 인스턴스가 없을 때만 스켈레톤 표시 (Layout Jump 방지)
  if (status !== 'loaded') {
    return (
      <View style={styles.container}>
        <NativeAdSkeleton height={adHeight} />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <NativeAdView nativeAd={nativeAd} style={[styles.adView]}>
        <View
          style={[
            styles.bannerLayout,
            { height: adHeight },
            !banner && styles.layoutBorder,
          ]}
        >
          {nativeAd.icon && (
            <NativeAsset assetType={NativeAssetType.ICON}>
              <Image
                source={{ uri: nativeAd.icon.url }}
                style={styles.bannerLayoutIcon}
                resizeMode="contain"
              />
            </NativeAsset>
          )}

          <View style={styles.contentInfo}>
            <View style={styles.headerWrapper}>
              {/* 구글 AdMob 필수: 광고 표기 (Ad Attribution Badge) */}
              <View style={styles.adBadge}>
                <BaseText
                  size={9}
                  minSize={12}
                  weight={'bold'}
                  style={styles.adBadgeText}
                >
                  광고
                </BaseText>
              </View>
              <View style={styles.headlineWrapper}>
                <NativeAsset assetType={NativeAssetType.HEADLINE}>
                  <BaseText
                    size={14}
                    minSize={14}
                    weight={'bold'}
                    style={styles.headline}
                    numberOfLines={1}
                  >
                    {nativeAd.headline}
                  </BaseText>
                </NativeAsset>
              </View>
            </View>

            {nativeAd.advertiser ? (
              <NativeAsset assetType={NativeAssetType.ADVERTISER}>
                <BaseText
                  size={11}
                  minSize={11}
                  weight={'medium'}
                  style={styles.advertiser}
                  numberOfLines={1}
                  ellipsizeMode="tail"
                >
                  {nativeAd.advertiser}
                </BaseText>
              </NativeAsset>
            ) : (
              <NativeAsset assetType={NativeAssetType.BODY}>
                <BaseText
                  size={12}
                  minSize={12}
                  weight={'medium'}
                  style={styles.advertiser}
                  numberOfLines={2}
                  ellipsizeMode="tail"
                >
                  {nativeAd.body}
                </BaseText>
              </NativeAsset>
            )}
            <View style={styles.footerWrapper}>
              {nativeAd.starRating && (
                <View style={styles.starRatingWrapper}>
                  <Star
                    size={px(14, 18)}
                    fill={COLOR['guide']}
                    stroke={COLOR['guide']}
                  />
                  <NativeAsset assetType={NativeAssetType.STAR_RATING}>
                    <BaseText size={12} minSize={12} weight={'medium'}>
                      {nativeAd.starRating}
                    </BaseText>
                  </NativeAsset>
                </View>
              )}
              {nativeAd.callToAction && (
                <View style={styles.bannerCallToAction}>
                  <NativeAsset assetType={NativeAssetType.CALL_TO_ACTION}>
                    <BaseText
                      size={12}
                      minSize={14}
                      weight={'bold'}
                      style={styles.callToActionText}
                      ellipsizeMode="tail"
                    >
                      {nativeAd.callToAction}
                    </BaseText>
                  </NativeAsset>
                </View>
              )}
            </View>
          </View>
        </View>
      </NativeAdView>
    </View>
  );
};

export const GlobalNativeAd = memo(GlobalNativeAdComponent);
GlobalNativeAd.displayName = 'GlobalNativeAd';

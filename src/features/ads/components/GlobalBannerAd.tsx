import React, { memo, useCallback, useState } from 'react';
import { View, Platform, StyleProp, ViewStyle } from 'react-native';
import { BannerAd, BannerAdSize } from 'react-native-google-mobile-ads';
import { AD_UNITS } from '../constants/ad_units';
import logger from '@utils/logger';
import { ADS_KEYWORDS } from '../constants/keyword';
import { styles } from '../styles/components/GlobalBannerAd';

interface IGlobalBannerAdProps {
  size?: BannerAdSize | string;
  style?: StyleProp<ViewStyle>;
}

const BANNER_REQUEST_OPTIONS = {
  // 테스트 환경에서는 키워드 사용 불가
  keywords: ADS_KEYWORDS,
  requestNonPersonalizedAdsOnly: true, // 필요 시 GDPR/CCPA 대응
};

const GlobalBannerAdComponent = ({
  size = BannerAdSize.ANCHORED_ADAPTIVE_BANNER,
  style,
}: IGlobalBannerAdProps) => {
  const [isError, setIsError] = useState(false);
  const adUnitId = AD_UNITS.BANNER;

  const handleAdFailedToLoad = useCallback((error: Error) => {
    logger.error(`BannerAd Failed to load: ${error}`);
    setIsError(true);
  }, []);

  // Web이거나 에러 발생, 혹은 ID가 없을 시 렌더링하지 않음
  if (Platform.OS === 'web' || isError || !adUnitId) return null;

  return (
    <View style={[styles.container, style]}>
      <BannerAd
        unitId={adUnitId}
        size={size}
        requestOptions={BANNER_REQUEST_OPTIONS}
        onAdFailedToLoad={handleAdFailedToLoad}
      />
    </View>
  );
};

export const GlobalBannerAd = memo(GlobalBannerAdComponent);
GlobalBannerAd.displayName = 'GlobalBannerAd';

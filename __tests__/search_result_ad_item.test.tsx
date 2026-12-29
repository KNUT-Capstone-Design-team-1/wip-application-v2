/// <reference types="jest" />
import React from 'react';
import { View } from 'react-native';
import { render } from '@testing-library/react-native';
import SearchResultAdItem from '@features/pill_search_result_list/components/molecules/SearchResultAdItem';
import { searchResultAdManager } from '@features/ads/services/searchResultAdManager';

const capturedNativeAssets: {
  assetType: string;
  child: React.ReactElement<any>;
}[] = [];

jest.mock('react-native-google-mobile-ads', () => {
  const { View: RNView } = jest.requireActual('react-native');

  return {
    __esModule: true,
    NativeAssetType: {
      ADVERTISER: 'advertiser',
      BODY: 'body',
      CALL_TO_ACTION: 'callToAction',
      HEADLINE: 'headline',
      PRICE: 'price',
      STORE: 'store',
      STAR_RATING: 'starRating',
      ICON: 'icon',
      IMAGE: 'image',
      MEDIA: 'media',
    },
    NativeAdView: ({ children, ...props }: any) => (
      <RNView testID="mock-native-ad-view" {...props}>
        {children}
      </RNView>
    ),
    NativeAsset: ({ assetType, children }: any) => {
      capturedNativeAssets.push({ assetType, child: children });
      return children;
    },
  };
});

jest.mock('@shopify/flash-list', () => {
  const ReactLib = jest.requireActual('react');
  return {
    __esModule: true,
    useRecyclingState: (initialValue: any) => ReactLib.useState(initialValue),
  };
});

jest.mock('@components/common/CustomImage', () => {
  const ReactLib = jest.requireActual('react');
  const { View: RNView } = jest.requireActual('react-native');
  const MockImage = ReactLib.forwardRef((props: any, ref: any) => (
    <RNView ref={ref} testID="mock-custom-image" {...props} />
  ));
  MockImage.displayName = 'MockCustomImage';
  return {
    __esModule: true,
    Image: MockImage,
    default: MockImage,
  };
});

jest.mock('@features/ads/services/searchResultAdManager', () => ({
  searchResultAdManager: {
    getSlotAd: jest.fn(),
    getOrBindAd: jest.fn(),
  },
}));

describe('SearchResultAdItem NativeAsset 등록 안전성', () => {
  beforeEach(() => {
    capturedNativeAssets.length = 0;
    jest.clearAllMocks();
  });

  it('Fabric 뷰 플래트닝으로 tag 조회가 실패하지 않도록 STAR_RATING의 View 자식에 collapsable={false}를 설정한다', () => {
    (searchResultAdManager.getSlotAd as jest.Mock).mockReturnValue({
      responseId: 'resp-star-1',
      headline: '테스트 광고',
      advertiser: '테스트 광고주',
      body: '테스트 설명 문구',
      starRating: 4.5,
      callToAction: '자세히 보기',
      icon: { url: 'https://example.com/icon.png' },
      images: [],
    });

    render(<SearchResultAdItem adId="ad-slot-1" />);

    const starRatingAsset = capturedNativeAssets.find(
      (entry) => entry.assetType === 'starRating',
    );
    expect(starRatingAsset).toBeDefined();
    expect(starRatingAsset?.child.type).toBe(View);
    expect(starRatingAsset?.child.props.collapsable).toBe(false);

    // 모든 NativeAsset의 직계 자식이 View라면 collapsable={false}가 보장되어야 한다
    capturedNativeAssets.forEach((entry) => {
      if (entry.child.type === View) {
        expect(entry.child.props.collapsable).toBe(false);
      }
    });
  });
});

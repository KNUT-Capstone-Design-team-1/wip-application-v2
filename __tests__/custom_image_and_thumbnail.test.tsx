/// <reference types="jest" />
import React from 'react';
import { Image as RNImage } from 'react-native';
import { fireEvent, render } from '@testing-library/react-native';
import { Image as CustomImage } from '../src/components/common/CustomImage';
import PillThumbnail from '../src/components/common/PillThumbnail';
import PillImageFallback from '../src/components/common/PillImageFallback';

const mockExpoImageProps: Record<string, unknown>[] = [];

jest.mock('expo-image', () => {
  const { forwardRef } = jest.requireActual('react');
  const { View } = jest.requireActual('react-native');
  const MockExpoImage = forwardRef(function MockExpoImage(
    props: Record<string, unknown>,
    _ref: unknown,
  ) {
    mockExpoImageProps.push(props);
    return (
      <View
        testID="mock-expo-image"
        onTouchEnd={props.onError as (() => void) | undefined}
      />
    );
  });
  return { Image: MockExpoImage };
});

jest.mock('react-native-svg', () => {
  const { View } = jest.requireActual('react-native');
  return {
    __esModule: true,
    default: ({ children }: { children?: React.ReactNode }) => (
      <View testID="mock-svg">{children}</View>
    ),
    G: ({ children }: { children?: React.ReactNode }) => (
      <View>{children}</View>
    ),
    Line: () => <View />,
    Rect: () => <View />,
  };
});

describe('T-01 CustomImage, PillThumbnail & PillImageFallback', () => {
  let resolveAssetSourceSpy: jest.SpyInstance;

  beforeEach(() => {
    mockExpoImageProps.length = 0;
    resolveAssetSourceSpy = jest
      .spyOn(RNImage, 'resolveAssetSource')
      .mockReturnValue({
        uri: 'asset://icon.png',
        width: 48,
        height: 48,
        scale: 1,
      });
  });

  afterEach(() => {
    resolveAssetSourceSpy.mockRestore();
  });

  describe('CustomImage', () => {
    it('disables downscaling by default and resolves dimensions for static number assets (SE-01)', () => {
      render(<CustomImage source={123 as any} />);

      expect(resolveAssetSourceSpy).toHaveBeenCalledTimes(1);
      expect(resolveAssetSourceSpy).toHaveBeenCalledWith(123);
      expect(mockExpoImageProps[0].allowDownscaling).toBe(false);
      expect(mockExpoImageProps[0].style).toEqual([{ width: 48, height: 48 }]);
    });

    it('enables downscaling by default and skips resolveAssetSource for remote/file URI sources', () => {
      render(
        <CustomImage
          source={{ uri: 'https://example.com/pill.jpg' }}
          style={{ width: 60, height: 60 }}
        />,
      );

      expect(resolveAssetSourceSpy).not.toHaveBeenCalled();
      expect(mockExpoImageProps[0].allowDownscaling).toBe(true);
    });

    it('respects explicit allowDownscaling prop overrides for both static and URI sources', () => {
      render(<CustomImage source={123 as any} allowDownscaling={true} />);
      render(
        <CustomImage
          source={{ uri: 'file://detail.jpg' }}
          allowDownscaling={false}
        />,
      );

      expect(mockExpoImageProps[0].allowDownscaling).toBe(true);
      expect(mockExpoImageProps[1].allowDownscaling).toBe(false);
    });
  });

  describe('PillThumbnail & PillImageFallback', () => {
    it('passes recyclingKey matching normalized URI and falls back on image error', () => {
      const { getByTestId, getByText } = render(
        <PillThumbnail
          uri="https://example.com/pill-1.jpg"
          style={{ width: 80, height: 80 }}
        />,
      );

      expect(mockExpoImageProps[0].recyclingKey).toBe(
        'https://example.com/pill-1.jpg',
      );
      expect(mockExpoImageProps[0].allowDownscaling).toBe(true);

      fireEvent(getByTestId('mock-expo-image'), 'touchEnd');
      expect(getByText('이미지 없음')).toBeTruthy();
    });

    it('hides fallback text label in compact thumbnails (<= 48px) while preserving accessibility label', () => {
      const { queryByText, getByLabelText } = render(
        <PillThumbnail uri={null} style={{ width: 36, height: 36 }} />,
      );

      expect(getByLabelText('이미지 없음')).toBeTruthy();
      expect(queryByText('이미지 없음')).toBeNull();
    });

    it('renders PillImageFallback label without adjustsFontSizeToFit binary-search measurement', () => {
      const { getByText } = render(<PillImageFallback />);
      const labelNode = getByText('이미지 없음');

      expect(labelNode.props.adjustsFontSizeToFit).toBeUndefined();
      expect(labelNode.props.minimumFontScale).toBeUndefined();
      expect(labelNode.props.numberOfLines).toBe(1);
      expect(labelNode.props.maxFontSizeMultiplier).toBe(1);
    });
  });
});

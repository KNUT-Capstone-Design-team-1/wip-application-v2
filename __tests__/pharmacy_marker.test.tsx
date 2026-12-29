/// <reference types="jest" />
import React from 'react';
import { Image, Platform } from 'react-native';
import { fireEvent, render } from '@testing-library/react-native';
import PharmacyMarker from '@features/nearby_pharmacy/components/atoms/PharmacyMarker';
import {
  MARKER_ANCHOR_SELECTED,
  MARKER_ANCHOR_UNSELECTED,
  MARKER_CENTER_OFFSET,
  MARKER_SELECTED_IMAGE,
  MARKER_SELECTED_IOS_CENTER_OFFSET,
  MARKER_SELECTED_SIZE,
  MARKER_UNSELECTED_IMAGE,
  MARKER_UNSELECTED_SIZE,
  MARKER_Z_INDEX_SELECTED,
  MARKER_Z_INDEX_UNSELECTED,
} from '@features/nearby_pharmacy/constants/map';
import { INearbyPharmacies } from '@services/database/types';

jest.mock('react-native-maps', () => {
  const { View } = jest.requireActual('react-native');
  return {
    Marker: ({ children, ...props }: any) => (
      <View testID="map-marker" {...props}>
        {children}
      </View>
    ),
  };
});

const MOCK_PHARMACY: INearbyPharmacies = {
  id: 'pharmacy-1',
  name: '테스트 약국',
  address: '서울특별시 중구 세종대로 110',
  telephone: '02-1234-5678',
  openTime: '0900',
  closeTime: '1800',
  X: '126.978',
  Y: '37.5665',
};

describe('PharmacyMarker', () => {
  const originalPlatformOS = Platform.OS;

  afterEach(() => {
    Object.defineProperty(Platform, 'OS', {
      configurable: true,
      value: originalPlatformOS,
    });
  });

  const setPlatformOS = (os: 'ios' | 'android') => {
    Object.defineProperty(Platform, 'OS', {
      configurable: true,
      value: os,
    });
  };

  it('iOS 비선택 마커는 투명 여백이 포함된 40x40 자식 Image와 기본 centerOffset을 사용한다', () => {
    setPlatformOS('ios');
    const onPress = jest.fn();

    const { getByTestId, UNSAFE_getAllByType } = render(
      <PharmacyMarker
        latitude={37.5665}
        longitude={126.978}
        pharmacy={MOCK_PHARMACY}
        selected={false}
        onPress={onPress}
      />,
    );

    const marker = getByTestId('map-marker');
    expect(marker.props.image).toBeUndefined();
    expect(marker.props.centerOffset).toEqual(MARKER_CENTER_OFFSET);
    expect(marker.props.zIndex).toBe(MARKER_Z_INDEX_UNSELECTED);
    expect(marker.props.opacity).toBe(1);

    const images = UNSAFE_getAllByType(Image);
    expect(images).toHaveLength(1);
    expect(images[0].props.source).toBe(MARKER_UNSELECTED_IMAGE);
    expect(images[0].props.style).toEqual({ width: 40, height: 40 });
    expect(images[0].props.style).toEqual(MARKER_UNSELECTED_SIZE);
    expect(images[0].props.resizeMode).toBe('contain');

    const stopPropagation = jest.fn();
    fireEvent(marker, 'press', { stopPropagation });
    expect(stopPropagation).toHaveBeenCalledTimes(1);
    expect(onPress).toHaveBeenCalledWith(MOCK_PHARMACY);
  });

  it('iOS 선택 마커는 선택 핀 Image와 하단 정렬용 centerOffset을 적용한다', () => {
    setPlatformOS('ios');

    const { getByTestId, UNSAFE_getAllByType } = render(
      <PharmacyMarker
        latitude={37.5665}
        longitude={126.978}
        pharmacy={MOCK_PHARMACY}
        selected={true}
        opacity={0}
        onPress={jest.fn()}
      />,
    );

    const marker = getByTestId('map-marker');
    expect(marker.props.image).toBeUndefined();
    expect(marker.props.centerOffset).toEqual(
      MARKER_SELECTED_IOS_CENTER_OFFSET,
    );
    expect(marker.props.zIndex).toBe(MARKER_Z_INDEX_SELECTED);
    expect(marker.props.opacity).toBe(0);

    const images = UNSAFE_getAllByType(Image);
    expect(images).toHaveLength(1);
    expect(images[0].props.source).toBe(MARKER_SELECTED_IMAGE);
    expect(images[0].props.style).toEqual(MARKER_SELECTED_SIZE);
  });

  it('Android 마커는 자식 뷰 없이 기존 정적 image prop 경로를 유지한다', () => {
    setPlatformOS('android');

    const { getByTestId, UNSAFE_queryAllByType, rerender } = render(
      <PharmacyMarker
        latitude={37.5665}
        longitude={126.978}
        pharmacy={MOCK_PHARMACY}
        selected={false}
        onPress={jest.fn()}
      />,
    );

    const unselectedMarker = getByTestId('map-marker');
    expect(unselectedMarker.props.image).toBe(MARKER_UNSELECTED_IMAGE);
    expect(unselectedMarker.props.anchor).toEqual(MARKER_ANCHOR_UNSELECTED);
    expect(unselectedMarker.props.centerOffset).toEqual(MARKER_CENTER_OFFSET);
    expect(unselectedMarker.props.tracksViewChanges).toBe(false);
    expect(UNSAFE_queryAllByType(Image)).toHaveLength(0);

    rerender(
      <PharmacyMarker
        latitude={37.5665}
        longitude={126.978}
        pharmacy={MOCK_PHARMACY}
        selected={true}
        onPress={jest.fn()}
      />,
    );

    const selectedMarker = getByTestId('map-marker');
    expect(selectedMarker.props.image).toBe(MARKER_SELECTED_IMAGE);
    expect(selectedMarker.props.anchor).toEqual(MARKER_ANCHOR_SELECTED);
    expect(selectedMarker.props.centerOffset).toEqual(MARKER_CENTER_OFFSET);
    expect(UNSAFE_queryAllByType(Image)).toHaveLength(0);
  });

  it('pharmacy가 null인 주차 마커는 onPress 콜백을 호출하지 않는다', () => {
    setPlatformOS('ios');
    const onPress = jest.fn();

    const { getByTestId } = render(
      <PharmacyMarker
        latitude={0}
        longitude={0}
        pharmacy={null}
        selected={true}
        opacity={0}
        onPress={onPress}
      />,
    );

    fireEvent(getByTestId('map-marker'), 'press', {
      stopPropagation: jest.fn(),
    });
    expect(onPress).not.toHaveBeenCalled();
  });
});

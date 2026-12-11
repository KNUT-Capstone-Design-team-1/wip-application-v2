/// <reference types="jest" />
import React from 'react';
import { render, fireEvent } from '@testing-library/react-native';
import ImageDetailModal from '../src/features/pill_image_search/components/organisms/ImageDetailModal';
import { usePillImageStore } from '../src/features/pill_image_search/store/pill_image_store';

jest.mock('lucide-react-native', () => {
  const { View } = jest.requireActual('react-native');
  return {
    X: () => <View testID="icon-x" />,
  };
});

jest.mock('@components/common/CustomImage', () => {
  const { View } = jest.requireActual('react-native');
  return {
    Image: ({ source }: any) => (
      <View testID="detail-image" accessibilityLabel={source?.uri} />
    ),
  };
});

jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 24, right: 0, bottom: 16, left: 0 }),
}));

jest.mock('react-native-gesture-handler', () => {
  const { View } = jest.requireActual('react-native');
  const chainable = () => {
    const api: any = {
      onBegin: () => api,
      onStart: () => api,
      onUpdate: () => api,
      onEnd: () => api,
      numberOfTaps: () => api,
    };
    return api;
  };
  return {
    GestureHandlerRootView: ({ children, style }: any) => (
      <View testID="gesture-root" style={style}>
        {children}
      </View>
    ),
    GestureDetector: ({ children }: any) => <View>{children}</View>,
    Gesture: {
      Pinch: chainable,
      Pan: chainable,
      Tap: chainable,
      Simultaneous: (...args: any[]) => args,
    },
  };
});

jest.mock('react-native-reanimated', () => {
  const { View } = jest.requireActual('react-native');
  return {
    __esModule: true,
    default: { View },
    useSharedValue: (v: number) => ({ value: v, get: () => v, set: () => {} }),
    useAnimatedStyle: () => ({}),
    withTiming: (v: number) => v,
    withSpring: (v: number) => v,
  };
});

describe('ImageDetailModal', () => {
  beforeEach(() => {
    usePillImageStore.getState().resetPillImages();
  });

  it('does not render when detailViewerSide is null', () => {
    usePillImageStore.getState().setFrontImage('file://front.jpg');
    const { queryByTestId } = render(<ImageDetailModal />);
    expect(queryByTestId('gesture-root')).toBeNull();
  });

  it('shows single side title and hides switch chips when only 1 image exists', () => {
    usePillImageStore.getState().setFrontImage('file://front.jpg');
    usePillImageStore.getState().setDetailViewerSide('front');

    const { getByText, queryByText, getByLabelText } = render(
      <ImageDetailModal />,
    );
    expect(getByText('앞면')).toBeTruthy();
    expect(queryByText('뒷면')).toBeNull();

    fireEvent.press(getByLabelText('닫기'));
    expect(usePillImageStore.getState().detailViewerSide).toBeNull();
  });

  it('shows front/back switch chips when 2 images exist and switches detailViewerSide', () => {
    usePillImageStore.getState().setPillImages({
      front: 'file://front.jpg',
      back: 'file://back.jpg',
    });
    usePillImageStore.getState().setDetailViewerSide('front');

    const { getByText, getByTestId } = render(<ImageDetailModal />);
    expect(getByTestId('detail-image').props.accessibilityLabel).toBe(
      'file://front.jpg',
    );

    fireEvent.press(getByText('뒷면'));
    expect(usePillImageStore.getState().detailViewerSide).toBe('back');
    expect(getByTestId('detail-image').props.accessibilityLabel).toBe(
      'file://back.jpg',
    );
  });
});

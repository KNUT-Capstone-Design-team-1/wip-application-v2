/// <reference types="jest" />
import React from 'react';
import { act, render, fireEvent } from '@testing-library/react-native';
import { CameraTopBar } from '../src/features/pill_image_search/components/molecules/CameraTopBar';
import { CameraCaptureBar } from '../src/features/pill_image_search/components/molecules/CameraCaptureBar';
import { usePillImageStore } from '../src/features/pill_image_search/store/pill_image_store';

jest.mock('lucide-react-native', () => {
  const { View } = jest.requireActual('react-native');
  return {
    X: () => <View testID="icon-x" />,
    Zap: () => <View testID="icon-zap" />,
    ZapOff: () => <View testID="icon-zap-off" />,
    ChevronRight: () => <View testID="icon-chevron" />,
  };
});

jest.mock('@components/common/CustomImage', () => {
  const { View } = jest.requireActual('react-native');
  return {
    Image: ({ source }: any) => (
      <View testID="slot-image" accessibilityLabel={source?.uri} />
    ),
  };
});

jest.mock('react-native-reanimated', () => {
  const { View } = jest.requireActual('react-native');
  return {
    __esModule: true,
    default: { View },
    FadeIn: { duration: () => ({}) },
    ZoomIn: { duration: () => ({}) },
    LinearTransition: { springify: () => ({}) },
    useSharedValue: (v: number) => ({ value: v, get: () => v, set: () => {} }),
    useAnimatedStyle: () => ({}),
    withSpring: (v: number) => v,
  };
});

jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 20, right: 0, bottom: 20, left: 0 }),
}));

jest.mock(
  '../src/features/pill_image_search/hooks/usePillImageActions',
  () => ({
    usePillImageActions: () => ({
      handlePreviewPress: jest.fn(),
    }),
  }),
);

describe('CameraTopBar', () => {
  beforeEach(() => {
    usePillImageStore.getState().resetPillImages();
  });

  it('shows only front slot when no photo is captured, and hides status chip', () => {
    const { getByText, queryByText } = render(
      <CameraTopBar
        onClose={jest.fn()}
        torchMode="off"
        canUseTorch={true}
        onToggleTorch={jest.fn()}
      />,
    );

    expect(getByText('앞면')).toBeTruthy();
    expect(queryByText('뒷면')).toBeNull();
    expect(queryByText(/촬영 중/)).toBeNull();
  });

  it('reveals back slot after front photo is captured', () => {
    const { getByText, queryByText } = render(
      <CameraTopBar
        onClose={jest.fn()}
        torchMode="off"
        canUseTorch={true}
        onToggleTorch={jest.fn()}
      />,
    );

    expect(queryByText('뒷면')).toBeNull();

    act(() => {
      usePillImageStore.getState().setFrontImage('file://front.jpg');
    });

    expect(getByText('앞면')).toBeTruthy();
    expect(getByText('뒷면')).toBeTruthy();
  });

  it('hides torch toggle when canUseTorch is false and calls onToggleTorch when true', () => {
    const onToggleTorch = jest.fn();
    const { queryByLabelText, rerender, getByLabelText } = render(
      <CameraTopBar
        onClose={jest.fn()}
        torchMode="off"
        canUseTorch={false}
        onToggleTorch={onToggleTorch}
      />,
    );

    expect(queryByLabelText(/플래시/)).toBeNull();

    rerender(
      <CameraTopBar
        onClose={jest.fn()}
        torchMode="off"
        canUseTorch={true}
        onToggleTorch={onToggleTorch}
      />,
    );

    fireEvent.press(getByLabelText('플래시 켜기'));
    expect(onToggleTorch).toHaveBeenCalledTimes(1);
  });
});

describe('CameraCaptureBar', () => {
  beforeEach(() => {
    usePillImageStore.getState().resetPillImages();
  });

  it('disables done button at 0 images, enables at 1 image, and never shows a numeric count', () => {
    const { getByLabelText, getByText, queryByText } = render(
      <CameraCaptureBar
        onCapture={jest.fn()}
        onClose={jest.fn()}
        isProcessing={false}
      />,
    );

    expect(getByText('완료')).toBeTruthy();
    expect(queryByText(/완료\s*\(/)).toBeNull();
    expect(getByLabelText('촬영 완료').props.accessibilityState?.disabled).toBe(
      true,
    );

    act(() => {
      usePillImageStore.getState().setFrontImage('file://front.jpg');
    });

    expect(getByText('완료')).toBeTruthy();
    expect(queryByText(/완료\s*\(/)).toBeNull();
    expect(getByLabelText('촬영 완료').props.accessibilityState?.disabled).toBe(
      false,
    );
  });
});

/// <reference types="jest" />
import React from 'react';
import { act, render, fireEvent } from '@testing-library/react-native';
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
    Image: ({ source, allowDownscaling }: any) => (
      <View
        testID="detail-image"
        accessibilityLabel={source?.uri}
        accessibilityState={{ disabled: allowDownscaling }}
      />
    ),
  };
});

jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 24, right: 0, bottom: 16, left: 0 }),
}));

const gestureMocks: {
  onPinchBegin?: () => void;
  onPinchStart?: () => void;
  onPinchUpdate?: (e: { scale: number }) => void;
  onPinchEnd?: () => void;
  onPanBegin?: (e: { x: number; y: number }) => void;
  onPanStart?: () => void;
  onPanUpdate?: (e: { translationX: number; translationY: number }) => void;
  onPanEnd?: () => void;
  onPanFinalize?: () => void;
  onTapEnd?: (e: { x: number; y: number }, success: boolean) => void;
} = {};

jest.mock('react-native-gesture-handler', () => {
  const { View } = jest.requireActual('react-native');
  const chainable = (kind: 'pinch' | 'pan' | 'tap') => {
    const api: any = {
      maxPointers: () => api,
      minDistance: () => api,
      maxDuration: () => api,
      maxDistance: () => api,
      numberOfTaps: () => api,
      onBegin: (cb: any) => {
        if (kind === 'pinch') gestureMocks.onPinchBegin = cb;
        if (kind === 'pan') gestureMocks.onPanBegin = cb;
        return api;
      },
      onStart: (cb: any) => {
        if (kind === 'pinch') gestureMocks.onPinchStart = cb;
        if (kind === 'pan') gestureMocks.onPanStart = cb;
        return api;
      },
      onUpdate: (cb: any) => {
        if (kind === 'pinch') gestureMocks.onPinchUpdate = cb;
        if (kind === 'pan') gestureMocks.onPanUpdate = cb;
        return api;
      },
      onEnd: (cb: any) => {
        if (kind === 'pinch') gestureMocks.onPinchEnd = cb;
        if (kind === 'pan') gestureMocks.onPanEnd = cb;
        if (kind === 'tap') gestureMocks.onTapEnd = cb;
        return api;
      },
      onFinalize: (cb: any) => {
        if (kind === 'pan') gestureMocks.onPanFinalize = cb;
        return api;
      },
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
      Pinch: () => chainable('pinch'),
      Pan: () => chainable('pan'),
      Tap: () => chainable('tap'),
      Simultaneous: (...args: any[]) => args,
    },
  };
});

let mockLatestAnimatedStyleGetter: (() => Record<string, unknown>) | null =
  null;

jest.mock('react-native-reanimated', () => {
  const { View } = jest.requireActual('react-native');
  const { useRef } = jest.requireActual('react');
  return {
    __esModule: true,
    default: { View },
    useSharedValue: (initial: unknown) => {
      const ref = useRef(initial);
      const boxRef = useRef(null) as {
        current: {
          value: unknown;
          get: () => unknown;
          set: (next: unknown) => void;
        } | null;
      };
      if (!boxRef.current) {
        boxRef.current = {
          get value() {
            return ref.current;
          },
          set value(next: unknown) {
            ref.current = next;
          },
          get: () => ref.current,
          set: (next: unknown) => {
            ref.current = next;
          },
        };
      }
      return boxRef.current;
    },
    useAnimatedStyle: (factory: () => Record<string, unknown>) => {
      mockLatestAnimatedStyleGetter = factory;
      return factory();
    },
    withTiming: (v: number) => v,
    withSpring: (v: number) => v,
  };
});

describe('ImageDetailModal', () => {
  beforeEach(() => {
    usePillImageStore.getState().resetPillImages();
    mockLatestAnimatedStyleGetter = null;
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  const getCurrentScale = (): number => {
    const style = mockLatestAnimatedStyleGetter?.() as {
      transform?: { scale?: number }[];
    };
    const scaleEntry = style?.transform?.find((t) => 'scale' in t);
    return scaleEntry?.scale ?? 1;
  };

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
    expect(getByTestId('detail-image').props.accessibilityState.disabled).toBe(
      false,
    );

    fireEvent.press(getByText('뒷면'));
    expect(usePillImageStore.getState().detailViewerSide).toBe('back');
    expect(getByTestId('detail-image').props.accessibilityLabel).toBe(
      'file://back.jpg',
    );
  });

  it('supports double-tap drag (one-finger zoom) and double-tap toggle without conflict', () => {
    let nowMs = 10000;
    jest.spyOn(Date, 'now').mockImplementation(() => nowMs);

    usePillImageStore.getState().setFrontImage('file://front.jpg');
    usePillImageStore.getState().setDetailViewerSide('front');

    render(<ImageDetailModal />);
    expect(getCurrentScale()).toBe(1);

    // 1. 첫 탭 없이 드래그만 하면 원핑거 줌이 동작하지 않음
    act(() => {
      gestureMocks.onPanBegin?.({ x: 150, y: 200 });
      gestureMocks.onPanStart?.();
      gestureMocks.onPanUpdate?.({ translationX: 0, translationY: 150 });
      gestureMocks.onPanEnd?.();
      gestureMocks.onPanFinalize?.();
    });
    expect(getCurrentScale()).toBe(1);

    // 2. 더블탭 후 아래로 150px 드래그 -> 2배 확대
    act(() => {
      gestureMocks.onTapEnd?.({ x: 150, y: 200 }, true);
      nowMs += 120;
      gestureMocks.onPanBegin?.({ x: 152, y: 202 });
      gestureMocks.onPanStart?.();
      gestureMocks.onPanUpdate?.({ translationX: 0, translationY: 150 });
      gestureMocks.onPanEnd?.();
      gestureMocks.onPanFinalize?.();
    });
    expect(getCurrentScale()).toBeCloseTo(2);

    // 3. 더블탭 후 아래로 과도하게 드래그 -> MAX_SCALE(4)로 클램핑
    act(() => {
      nowMs += 500;
      gestureMocks.onTapEnd?.({ x: 150, y: 200 }, true);
      nowMs += 100;
      gestureMocks.onPanBegin?.({ x: 150, y: 200 });
      gestureMocks.onPanStart?.();
      gestureMocks.onPanUpdate?.({ translationX: 0, translationY: 500 });
      gestureMocks.onPanEnd?.();
      gestureMocks.onPanFinalize?.();
    });
    expect(getCurrentScale()).toBe(4);

    // 4. 확대 상태에서 빠른 더블탭 -> 1배로 복귀, 다시 빠른 더블탭 -> 2.5배 토글
    act(() => {
      nowMs += 500;
      gestureMocks.onTapEnd?.({ x: 150, y: 200 }, true);
      nowMs += 100;
      gestureMocks.onTapEnd?.({ x: 152, y: 202 }, true);
    });
    expect(getCurrentScale()).toBe(1);

    act(() => {
      nowMs += 500;
      gestureMocks.onTapEnd?.({ x: 150, y: 200 }, true);
      nowMs += 100;
      gestureMocks.onTapEnd?.({ x: 152, y: 202 }, true);
    });
    expect(getCurrentScale()).toBe(2.5);
  });
});

/// <reference types="jest" />
import React from 'react';
import { act, fireEvent, render, waitFor } from '@testing-library/react-native';
import ImageCropModal from '../src/features/pill_image_search/components/organisms/ImageCropModal';
import { useImageCropModalStore } from '../src/features/pill_image_search/store/image_crop_modal_store';

const mockRotate = jest.fn();
const mockCrop = jest.fn();
const mockResize = jest.fn();
const mockRelease = jest.fn();
const mockSaveAsync = jest.fn();
const mockRenderAsync = jest.fn();

jest.mock('expo-image-manipulator', () => {
  const buildContext = () => {
    const ctx: Record<string, unknown> = {
      rotate: (...args: unknown[]) => {
        mockRotate(...args);
        return ctx;
      },
      crop: (...args: unknown[]) => {
        mockCrop(...args);
        return ctx;
      },
      resize: (...args: unknown[]) => {
        mockResize(...args);
        return ctx;
      },
      renderAsync: (...args: unknown[]) => mockRenderAsync(...args),
      release: mockRelease,
    };
    return ctx;
  };
  return {
    ImageManipulator: {
      manipulate: jest.fn(() => buildContext()),
    },
    SaveFormat: {
      JPEG: 'jpeg',
      PNG: 'png',
      WEBP: 'webp',
    },
  };
});

const mockHandleCropComplete = jest.fn();
jest.mock(
  '../src/features/pill_image_search/hooks/usePillImageActions',
  () => ({
    pillImageStoreActions: {
      handleCropComplete: (...args: unknown[]) =>
        mockHandleCropComplete(...args),
    },
  }),
);

jest.mock('@hooks/use_toast', () => ({
  useToast: () => ({
    showToast: jest.fn(),
  }),
}));

jest.mock('@utils/logger', () => ({
  __esModule: true,
  default: {
    info: jest.fn(),
    warn: jest.fn(),
    error: jest.fn(),
  },
}));

jest.mock('lucide-react-native', () => {
  const { View } = jest.requireActual('react-native');
  return {
    X: () => <View testID="icon-x" />,
    TriangleAlert: () => <View testID="icon-alert" />,
  };
});

jest.mock('react-native-worklets', () => ({
  scheduleOnRN: (fn: (...args: unknown[]) => void, ...args: unknown[]) =>
    fn(...args),
}));

jest.mock('expo-image', () => ({
  useImage: jest.fn(() => null),
}));

jest.mock('@components/common/CustomImage', () => {
  const { View } = jest.requireActual('react-native');
  return {
    Image: ({ source }: any) => (
      <View testID="crop-target-image" accessibilityLabel={source?.uri} />
    ),
  };
});

jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 24, right: 0, bottom: 16, left: 0 }),
}));

const gestureMocks: {
  onPinchStart?: () => void;
  onPinchUpdate?: (e: { scale: number }) => void;
  onPinchEnd?: () => void;
  onRotationBegin?: () => void;
  onRotationStart?: () => void;
  onRotationUpdate?: (e: { rotation: number }) => void;
  onRotationEnd?: () => void;
  onRotationFinalize?: () => void;
  onPanBegin?: (e: { x: number; y: number }) => void;
  onPanStart?: () => void;
  onPanUpdate?: (e: { translationX: number; translationY: number }) => void;
  onPanEnd?: () => void;
  onPanFinalize?: () => void;
  onTapEnd?: (e: { x: number; y: number }, success: boolean) => void;
} = {};
jest.mock('react-native-gesture-handler', () => {
  const { View } = jest.requireActual('react-native');
  const chainable = (kind?: 'pinch' | 'rotation' | 'pan' | 'tap') => {
    const api: any = {
      maxPointers: () => api,
      minDistance: () => api,
      maxDuration: () => api,
      maxDistance: () => api,
      onBegin: (cb: any) => {
        if (kind === 'rotation') gestureMocks.onRotationBegin = cb;
        if (kind === 'pan') gestureMocks.onPanBegin = cb;
        return api;
      },
      onStart: (cb: any) => {
        if (kind === 'pinch') gestureMocks.onPinchStart = cb;
        if (kind === 'rotation') gestureMocks.onRotationStart = cb;
        if (kind === 'pan') gestureMocks.onPanStart = cb;
        return api;
      },
      onUpdate: (cb: any) => {
        if (kind === 'pinch') gestureMocks.onPinchUpdate = cb;
        if (kind === 'rotation') gestureMocks.onRotationUpdate = cb;
        if (kind === 'pan') gestureMocks.onPanUpdate = cb;
        return api;
      },
      onEnd: (cb: any) => {
        if (kind === 'pinch') gestureMocks.onPinchEnd = cb;
        if (kind === 'rotation') gestureMocks.onRotationEnd = cb;
        if (kind === 'pan') gestureMocks.onPanEnd = cb;
        if (kind === 'tap') gestureMocks.onTapEnd = cb;
        return api;
      },
      onFinalize: (cb: any) => {
        if (kind === 'rotation') gestureMocks.onRotationFinalize = cb;
        if (kind === 'pan') gestureMocks.onPanFinalize = cb;
        return api;
      },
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
      Pinch: () => chainable('pinch'),
      Rotation: () => chainable('rotation'),
      Pan: () => chainable('pan'),
      Tap: () => chainable('tap'),
      Simultaneous: (...args: any[]) => args,
    },
  };
});

jest.mock('react-native-reanimated', () => {
  const { View } = jest.requireActual('react-native');
  const { useRef } = jest.requireActual('react');
  return {
    __esModule: true,
    default: { View },
    useSharedValue: (initial: number) => {
      const ref = useRef(initial);
      const boxRef = useRef(null) as {
        current: {
          value: number;
          get: () => number;
          set: (next: number) => void;
        } | null;
      };
      if (!boxRef.current) {
        boxRef.current = {
          get value() {
            return ref.current;
          },
          set value(next: number) {
            ref.current = next;
          },
          get: () => ref.current,
          set: (next: number) => {
            ref.current = next;
          },
        };
      }
      return boxRef.current;
    },
    useAnimatedStyle: () => ({}),
    withSpring: (v: number) => v,
    withTiming: (v: number) => v,
  };
});

describe('ImageCropModal', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    useImageCropModalStore.getState().closeCropModal();

    mockSaveAsync.mockResolvedValue({
      uri: 'file://cropped.jpg',
      width: 1536,
      height: 1536,
    });
    mockRenderAsync.mockResolvedValue({
      width: 3024,
      height: 4032,
      saveAsync: mockSaveAsync,
      release: mockRelease,
    });
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('processes 2-image sequential crop queue (front -> back) with 1536px resize cap and JPEG 0.9, without rotate button', async () => {
    const { getByText, queryByText, queryByLabelText } = render(
      <ImageCropModal />,
    );
    expect(queryByText('앞면 사진 자르기')).toBeNull();

    act(() => {
      useImageCropModalStore.getState().openCropQueue([
        {
          uri: 'file://front-raw.jpg',
          side: 'front',
          width: 3024,
          height: 4032,
        },
        {
          uri: 'file://back-raw.jpg',
          side: 'back',
          width: 3024,
          height: 4032,
        },
      ]);
    });

    expect(getByText('앞면 사진 자르기')).toBeTruthy();
    expect(getByText('1 / 2')).toBeTruthy();
    expect(getByText('다음')).toBeTruthy();
    expect(queryByLabelText('90도 회전')).toBeNull();

    await act(async () => {
      fireEvent.press(getByText('다음'));
    });

    await waitFor(() => {
      expect(mockHandleCropComplete).toHaveBeenCalledWith(
        'front',
        'file://cropped.jpg',
      );
    });
    expect(mockCrop).toHaveBeenCalledWith({
      originX: 0,
      originY: 504,
      width: 3024,
      height: 3024,
    });
    expect(mockResize).toHaveBeenCalledWith({ width: 1536, height: 1536 });
    expect(mockSaveAsync).toHaveBeenCalledWith({
      format: 'jpeg',
      compress: 0.9,
    });
    // sourceSize가 알려진 비회전 크롭은 1회 renderAsync 단일 패스로 완료
    expect(mockRenderAsync).toHaveBeenCalledTimes(1);

    expect(getByText('뒷면 사진 자르기')).toBeTruthy();
    expect(getByText('2 / 2')).toBeTruthy();
    expect(getByText('적용하기')).toBeTruthy();

    await act(async () => {
      fireEvent.press(getByText('적용하기'));
    });

    await waitFor(() => {
      expect(mockHandleCropComplete).toHaveBeenCalledWith(
        'back',
        'file://cropped.jpg',
      );
    });
    expect(useImageCropModalStore.getState().isOpen).toBe(false);
  });

  it('rotates freely via two-finger gesture with auto-scale to prevent black corners', async () => {
    const { getByText } = render(<ImageCropModal />);

    act(() => {
      useImageCropModalStore.getState().openCropQueue([
        {
          uri: 'file://front-raw.jpg',
          side: 'front',
          width: 3024,
          height: 4032,
        },
      ]);
    });

    // 33도 회전 제스처 -> 데드존 3도 제외 +30도 회전
    act(() => {
      gestureMocks.onRotationBegin?.();
      gestureMocks.onRotationStart?.();
      gestureMocks.onRotationUpdate?.({ rotation: (33 * Math.PI) / 180 });
      gestureMocks.onRotationEnd?.();
      gestureMocks.onRotationFinalize?.();
    });

    await act(async () => {
      fireEvent.press(getByText('적용하기'));
    });

    await waitFor(() => {
      expect(mockRotate).toHaveBeenCalledTimes(1);
    });
    expect(mockRotate.mock.calls[0][0]).toBeCloseTo(30);
    // 30도 최소 배율 (cos30 + sin30 ≈ 1.366025) 적용으로 3024 / 1.366025 ≈ 2214
    const expectedSide = Math.round(
      3024 / (Math.cos(Math.PI / 6) + Math.sin(Math.PI / 6)),
    );
    expect(mockCrop).toHaveBeenCalledWith(
      expect.objectContaining({
        width: expectedSide,
        height: expectedSide,
      }),
    );
    // sourceSize가 알려진 회전 크롭은 origRef 생략으로 2회 renderAsync(회전 + 크롭/리사이즈)만 수행
    expect(mockRenderAsync).toHaveBeenCalledTimes(2);
  });

  it('preserves 2x zoomed scale across two-finger 90-degree rotation', async () => {
    const { getByText } = render(<ImageCropModal />);

    act(() => {
      useImageCropModalStore.getState().openCropQueue([
        {
          uri: 'file://front-raw.jpg',
          side: 'front',
          width: 3024,
          height: 4032,
        },
      ]);
    });

    act(() => {
      gestureMocks.onPinchStart?.();
      gestureMocks.onPinchUpdate?.({ scale: 2 });
      gestureMocks.onPinchEnd?.();
      gestureMocks.onRotationBegin?.();
      gestureMocks.onRotationStart?.();
      gestureMocks.onRotationUpdate?.({ rotation: (93 * Math.PI) / 180 });
      gestureMocks.onRotationEnd?.();
      gestureMocks.onRotationFinalize?.();
    });

    await act(async () => {
      fireEvent.press(getByText('적용하기'));
    });

    await waitFor(() => {
      expect(mockRotate).toHaveBeenCalledTimes(1);
    });
    expect(mockRotate.mock.calls[0][0]).toBeCloseTo(90);
    // 확대 배율(2x) 유지 -> 3024 / 2 = 1512
    expect(mockCrop).toHaveBeenCalledWith(
      expect.objectContaining({
        width: 1512,
        height: 1512,
      }),
    );
  });

  it('shows low-resolution chip for <512px images without upscaling and warns on 512~767px or over-zoomed crops', async () => {
    mockRenderAsync.mockResolvedValue({
      width: 200,
      height: 200,
      saveAsync: mockSaveAsync,
      release: mockRelease,
    });

    const { getByText, getByTestId, queryByTestId } = render(
      <ImageCropModal />,
    );

    act(() => {
      useImageCropModalStore
        .getState()
        .openCropQueue([
          { uri: 'file://small.jpg', side: 'front', width: 200, height: 200 },
        ]);
    });

    // stageSize 측정 전에는 위치 점프 방지를 위해 Chip을 렌더링하지 않음
    expect(queryByTestId('crop-quality-warning-chip')).toBeNull();

    act(() => {
      fireEvent(getByTestId('crop-stage-area'), 'layout', {
        nativeEvent: { layout: { width: 390, height: 560 } },
      });
    });

    expect(getByTestId('crop-quality-warning-chip')).toBeTruthy();
    expect(
      getByText('저해상도 이미지는 확대가 제한되며 인식률이 낮을 수 있어요.'),
    ).toBeTruthy();

    await act(async () => {
      fireEvent.press(getByText('적용하기'));
    });

    await waitFor(() => {
      expect(mockCrop).toHaveBeenCalledTimes(1);
    });
    expect(mockRotate).not.toHaveBeenCalled();
    expect(mockResize).not.toHaveBeenCalled();

    // 512~767px 구간 원본은 확대 가능하지만 768px 미만 경고 Chip 표시
    act(() => {
      useImageCropModalStore
        .getState()
        .openCropQueue([
          { uri: 'file://mid.jpg', side: 'front', width: 640, height: 640 },
        ]);
    });
    expect(getByTestId('crop-quality-warning-chip')).toBeTruthy();
    expect(getByText('해상도가 낮아 인식률이 떨어질 수 있어요.')).toBeTruthy();

    // 고해상도(3024x4032) 원본은 기본 상태에서 경고 없음 -> 4.5x 확대(672px < 768px) 시 과도한 확대 Chip 표시
    act(() => {
      useImageCropModalStore.getState().openCropQueue([
        {
          uri: 'file://high.jpg',
          side: 'front',
          width: 3024,
          height: 4032,
        },
      ]);
    });
    expect(queryByTestId('crop-quality-warning-chip')).toBeNull();

    act(() => {
      gestureMocks.onPinchStart?.();
      gestureMocks.onPinchUpdate?.({ scale: 4.5 });
      gestureMocks.onPinchEnd?.();
    });
    expect(getByTestId('crop-quality-warning-chip')).toBeTruthy();
    expect(getByText('과도한 확대로 인식률이 낮아질 수 있어요.')).toBeTruthy();
  });

  it('zooms via one-finger zoom (double-tap then vertical drag) and resets rotation+scale on double-tap', async () => {
    let nowMs = 10000;
    jest.spyOn(Date, 'now').mockImplementation(() => nowMs);

    const { getByText } = render(<ImageCropModal />);

    act(() => {
      useImageCropModalStore.getState().openCropQueue([
        {
          uri: 'file://front-raw.jpg',
          side: 'front',
          width: 3024,
          height: 4032,
        },
      ]);
    });

    act(() => {
      gestureMocks.onTapEnd?.({ x: 150, y: 200 }, true);
      nowMs += 120;
      gestureMocks.onPanBegin?.({ x: 152, y: 202 });
      gestureMocks.onPanStart?.();
      gestureMocks.onPanUpdate?.({ translationX: 0, translationY: 150 });
      gestureMocks.onPanEnd?.();
      gestureMocks.onPanFinalize?.();
    });

    await act(async () => {
      fireEvent.press(getByText('적용하기'));
    });

    await waitFor(() => {
      expect(mockCrop).toHaveBeenCalledWith({
        originX: 756,
        originY: 1260,
        width: 1512,
        height: 1512,
      });
    });

    // 모달 재오픈 후 회전+확대 상태에서 빠른 더블탭 시 0도/1x로 리셋
    mockCrop.mockClear();
    mockRotate.mockClear();
    act(() => {
      useImageCropModalStore.getState().openCropQueue([
        {
          uri: 'file://front-raw.jpg',
          side: 'front',
          width: 3024,
          height: 4032,
        },
      ]);
    });
    act(() => {
      gestureMocks.onPinchStart?.();
      gestureMocks.onPinchUpdate?.({ scale: 2 });
      gestureMocks.onPinchEnd?.();
      gestureMocks.onRotationBegin?.();
      gestureMocks.onRotationStart?.();
      gestureMocks.onRotationUpdate?.({ rotation: (33 * Math.PI) / 180 });
      gestureMocks.onRotationEnd?.();
      nowMs += 1000;
      gestureMocks.onTapEnd?.({ x: 150, y: 200 }, true);
      nowMs += 100;
      gestureMocks.onTapEnd?.({ x: 152, y: 202 }, true);
    });

    await act(async () => {
      fireEvent.press(getByText('적용하기'));
    });

    await waitFor(() => {
      expect(mockCrop).toHaveBeenCalledWith({
        originX: 0,
        originY: 504,
        width: 3024,
        height: 3024,
      });
    });
    expect(mockRotate).not.toHaveBeenCalled();
  });
});

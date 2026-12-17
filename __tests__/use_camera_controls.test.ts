/// <reference types="jest" />
import { act, renderHook } from '@testing-library/react-native';
import type {
  CameraController,
  CameraDevice,
  CameraRef,
} from 'react-native-vision-camera';
import { useCameraControls } from '../src/features/pill_image_search/hooks/useCameraControls';

const gestureHandlers: {
  pinchOnBegin?: () => void;
  pinchOnUpdate?: (e: { scale: number }) => void;
  pinchOnEnd?: () => void;
} = {};

jest.mock('react-native-gesture-handler', () => {
  const chainable = (kind: 'pinch' | 'tap') => {
    const api: Record<string, unknown> = {
      onBegin: (cb: () => void) => {
        if (kind === 'pinch') gestureHandlers.pinchOnBegin = cb;
        return api;
      },
      onUpdate: (cb: (e: { scale: number }) => void) => {
        if (kind === 'pinch') gestureHandlers.pinchOnUpdate = cb;
        return api;
      },
      onEnd: (cb: () => void) => {
        if (kind === 'pinch') gestureHandlers.pinchOnEnd = cb;
        return api;
      },
    };
    return api;
  };
  return {
    Gesture: {
      Pinch: () => chainable('pinch'),
      Tap: () => chainable('tap'),
    },
  };
});

jest.mock('react-native-reanimated', () => {
  const { useRef } = jest.requireActual('react');
  return {
    __esModule: true,
    useSharedValue: (initial: number) => {
      const ref = useRef(initial);
      const boxRef = useRef<{
        value: number;
        get: () => number;
        set: (next: number) => void;
      } | null>(null);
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
  };
});

jest.mock('react-native-worklets', () => ({
  scheduleOnRN: (fn: (...args: unknown[]) => void, ...args: unknown[]) =>
    fn(...args),
}));

describe('useCameraControls', () => {
  beforeEach(() => {
    gestureHandlers.pinchOnBegin = undefined;
    gestureHandlers.pinchOnUpdate = undefined;
    gestureHandlers.pinchOnEnd = undefined;
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  const createMockSetup = () => {
    const setZoom = jest.fn().mockResolvedValue(undefined);
    const startZoomAnimation = jest.fn().mockResolvedValue(undefined);
    const cancelZoomAnimation = jest.fn().mockResolvedValue(undefined);
    const focusTo = jest.fn().mockResolvedValue(undefined);
    const controller = {
      zoom: 1,
      minZoom: 1,
      maxZoom: 5,
      setZoom,
      startZoomAnimation,
      cancelZoomAnimation,
    } as unknown as CameraController;
    const device = {
      minZoom: 1,
      maxZoom: 5,
      hasTorch: true,
      supportsFocusMetering: true,
    } as unknown as CameraDevice;
    const cameraRef = {
      current: {
        controller,
        focusTo,
      } as unknown as CameraRef,
    };
    return {
      controller,
      device,
      cameraRef,
      setZoom,
      startZoomAnimation,
      cancelZoomAnimation,
      focusTo,
    };
  };

  it('keeps cameraTorchMode undefined and ignores zoom/torch actions before session starts', () => {
    const { device, cameraRef, setZoom, startZoomAnimation } =
      createMockSetup();
    const { result } = renderHook(() =>
      useCameraControls({ cameraRef, device, isFocused: true }),
    );

    expect(result.current.cameraTorchMode).toBeUndefined();
    expect(result.current.torchMode).toBe('off');

    act(() => {
      result.current.handleZoomPreset(2);
      result.current.toggleTorch();
    });

    expect(setZoom).not.toHaveBeenCalled();
    expect(startZoomAnimation).not.toHaveBeenCalled();
    expect(result.current.cameraTorchMode).toBeUndefined();
  });

  it('delegates zoom preset transition to native startZoomAnimation without JS rAF loop', () => {
    const { device, cameraRef, setZoom, startZoomAnimation } =
      createMockSetup();
    const { result } = renderHook(() =>
      useCameraControls({ cameraRef, device, isFocused: true }),
    );

    act(() => {
      result.current.handleSessionStarted();
    });

    act(() => {
      result.current.handleZoomPreset(2);
    });

    expect(startZoomAnimation).toHaveBeenCalledTimes(1);
    expect(startZoomAnimation).toHaveBeenCalledWith(2, expect.any(Number));
    expect(setZoom).not.toHaveBeenCalled();
    expect(result.current.displayZoom).toBe(2);

    // 동일 배율 재선택 시 startZoomAnimation 대신 setZoom 즉시 반영
    act(() => {
      result.current.handleZoomPreset(2);
    });
    expect(startZoomAnimation).toHaveBeenCalledTimes(1);
    expect(setZoom).toHaveBeenCalledWith(2);
  });

  it('cancels native zoom animation and resets torch state when session stops', () => {
    const { device, cameraRef, startZoomAnimation, cancelZoomAnimation } =
      createMockSetup();
    const { result } = renderHook(() =>
      useCameraControls({ cameraRef, device, isFocused: true }),
    );

    act(() => {
      result.current.handleSessionStarted();
    });
    act(() => {
      result.current.toggleTorch();
    });
    expect(result.current.cameraTorchMode).toBe('on');

    act(() => {
      result.current.handleZoomPreset(3);
    });
    expect(startZoomAnimation).toHaveBeenCalledTimes(1);

    act(() => {
      result.current.handleSessionStopped();
    });

    expect(cancelZoomAnimation).toHaveBeenCalledTimes(1);
    expect(result.current.cameraTorchMode).toBeUndefined();
    expect(result.current.torchMode).toBe('off');
  });

  it('throttles tiny pinch zoom deltas and cancels active preset zoom on pinch begin', () => {
    const { device, cameraRef, setZoom, cancelZoomAnimation } =
      createMockSetup();
    const { result } = renderHook(() =>
      useCameraControls({ cameraRef, device, isFocused: true }),
    );

    act(() => {
      result.current.handleSessionStarted();
    });

    act(() => {
      gestureHandlers.pinchOnBegin?.();
      // 0.015 미만 미세 변화는 브리지 호출 생략
      gestureHandlers.pinchOnUpdate?.({ scale: 1.005 });
    });

    expect(cancelZoomAnimation).toHaveBeenCalledTimes(1);
    expect(setZoom).not.toHaveBeenCalled();

    act(() => {
      gestureHandlers.pinchOnUpdate?.({ scale: 1.5 });
    });

    expect(setZoom).toHaveBeenCalledTimes(1);
    expect(setZoom).toHaveBeenCalledWith(1.5);
    expect(result.current.displayZoom).toBe(1.5);

    act(() => {
      gestureHandlers.pinchOnEnd?.();
    });

    expect(setZoom).toHaveBeenCalledTimes(2);
    expect(setZoom).toHaveBeenLastCalledWith(1.5);
  });

  it('transitions cameraTorchMode from undefined to on and off when toggled during active session', () => {
    const { device, cameraRef } = createMockSetup();
    const { result } = renderHook(() =>
      useCameraControls({ cameraRef, device, isFocused: true }),
    );

    act(() => {
      result.current.handleSessionStarted();
    });
    expect(result.current.cameraTorchMode).toBeUndefined();

    act(() => {
      result.current.toggleTorch();
    });
    expect(result.current.cameraTorchMode).toBe('on');
    expect(result.current.torchMode).toBe('on');

    act(() => {
      result.current.toggleTorch();
    });
    expect(result.current.cameraTorchMode).toBe('off');
    expect(result.current.torchMode).toBe('off');
  });
});

/// <reference types="jest" />
import { act, renderHook } from '@testing-library/react-native';
import type {
  CameraController,
  CameraDevice,
  CameraRef,
} from 'react-native-vision-camera';
import { useCameraControls } from '../src/features/pill_image_search/hooks/useCameraControls';

jest.mock('react-native-gesture-handler', () => {
  const chainable = () => {
    const api: Record<string, unknown> = {
      onBegin: () => api,
      onUpdate: () => api,
      onEnd: () => api,
    };
    return api;
  };
  return {
    Gesture: {
      Pinch: chainable,
      Tap: chainable,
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
  let nowMs = 1000;
  let nextRafId = 1;
  let rafCallbacks: Map<number, FrameRequestCallback>;
  let cancelRafSpy: jest.SpyInstance;

  beforeEach(() => {
    nowMs = 1000;
    nextRafId = 1;
    rafCallbacks = new Map();

    jest.spyOn(Date, 'now').mockImplementation(() => nowMs);
    jest
      .spyOn(global, 'requestAnimationFrame')
      .mockImplementation((cb: FrameRequestCallback) => {
        const id = nextRafId++;
        rafCallbacks.set(id, cb);
        return id;
      });
    cancelRafSpy = jest
      .spyOn(global, 'cancelAnimationFrame')
      .mockImplementation((id: number) => {
        rafCallbacks.delete(id);
      });
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  const flushNextFrame = (advanceMs: number) => {
    nowMs += advanceMs;
    const entries = Array.from(rafCallbacks.entries());
    rafCallbacks.clear();
    entries.forEach(([, cb]) => cb(nowMs));
  };

  const createMockSetup = () => {
    const setZoom = jest.fn().mockResolvedValue(undefined);
    const focusTo = jest.fn().mockResolvedValue(undefined);
    const controller = {
      zoom: 1,
      minZoom: 1,
      maxZoom: 5,
      setZoom,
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
    return { controller, device, cameraRef, setZoom, focusTo };
  };

  it('keeps cameraTorchMode undefined and ignores zoom/torch actions before session starts', () => {
    const { device, cameraRef, setZoom } = createMockSetup();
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
    expect(rafCallbacks.size).toBe(0);
    expect(result.current.cameraTorchMode).toBeUndefined();
  });

  it('animates zoom incrementally via rAF setZoom after session starts', () => {
    const { device, cameraRef, setZoom } = createMockSetup();
    const { result } = renderHook(() =>
      useCameraControls({ cameraRef, device, isFocused: true }),
    );

    act(() => {
      result.current.handleSessionStarted();
    });

    act(() => {
      result.current.handleZoomPreset(2);
    });

    expect(rafCallbacks.size).toBe(1);

    act(() => {
      flushNextFrame(110);
    });

    expect(setZoom).toHaveBeenCalledTimes(1);
    const midZoom = setZoom.mock.calls[0][0];
    expect(midZoom).toBeGreaterThan(1);
    expect(midZoom).toBeLessThan(2);
    expect(rafCallbacks.size).toBe(1);

    act(() => {
      flushNextFrame(110);
    });

    expect(setZoom).toHaveBeenCalledTimes(2);
    expect(setZoom.mock.calls[1][0]).toBe(2);
    expect(result.current.displayZoom).toBe(2);
    expect(rafCallbacks.size).toBe(0);
  });

  it('cancels active rAF zoom animation and resets torch state when session stops', () => {
    const { device, cameraRef, setZoom } = createMockSetup();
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
    act(() => {
      flushNextFrame(50);
    });
    expect(setZoom).toHaveBeenCalledTimes(1);
    expect(rafCallbacks.size).toBe(1);

    act(() => {
      result.current.handleSessionStopped();
    });

    expect(cancelRafSpy).toHaveBeenCalled();
    expect(rafCallbacks.size).toBe(0);
    expect(result.current.cameraTorchMode).toBeUndefined();
    expect(result.current.torchMode).toBe('off');
    expect(setZoom).toHaveBeenCalledTimes(1);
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

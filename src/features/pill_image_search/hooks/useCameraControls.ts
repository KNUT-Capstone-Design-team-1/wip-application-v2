import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type RefObject,
} from 'react';
import { Gesture } from 'react-native-gesture-handler';
import { useSharedValue, withTiming } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import type {
  CameraDevice,
  CameraRef,
  TorchMode,
} from 'react-native-vision-camera';
import {
  clampCameraZoom,
  getSupportedZoomPresets,
} from '../utils/cameraZoomUtils';

const PRACTICAL_MAX_ZOOM = 5;
const ZOOM_ANIMATION_MS = 220;

interface UseCameraControlsParams {
  cameraRef: RefObject<CameraRef | null>;
  device: CameraDevice | undefined;
  isFocused: boolean;
}

export interface FocusPoint {
  x: number;
  y: number;
}

/**
 * VisionCamera v5 기반 줌(핀치 + 프리셋), 탭 투 포커스, 토치(플래시) 제어 훅.
 * Reanimated 4 SharedValue는 React Compiler 호환을 위해 .get() / .set()으로 접근합니다.
 */
export const useCameraControls = ({
  cameraRef,
  device,
  isFocused,
}: UseCameraControlsParams) => {
  const zoom = useSharedValue(1);
  const startZoom = useSharedValue(1);

  const [zoomBounds, setZoomBounds] = useState<{
    min: number;
    max: number;
  } | null>(null);
  const [displayZoom, setDisplayZoom] = useState(1);
  const [torchEnabled, setTorchEnabled] = useState(false);
  const [focusPoint, setFocusPoint] = useState<FocusPoint | null>(null);
  const [focusKey, setFocusKey] = useState(0);

  const minZoom = zoomBounds?.min ?? device?.minZoom ?? 1;
  const maxZoom = zoomBounds?.max ?? device?.maxZoom ?? 1;
  const cappedMaxZoom = Math.max(
    minZoom,
    Math.min(maxZoom, PRACTICAL_MAX_ZOOM),
  );

  const zoomPresets = useMemo(
    () => getSupportedZoomPresets(minZoom, cappedMaxZoom),
    [minZoom, cappedMaxZoom],
  );

  const canUseTorch = Boolean(device?.hasTorch);
  const torchMode: TorchMode =
    isFocused && canUseTorch && torchEnabled ? 'on' : 'off';

  const syncZoomBounds = useCallback(() => {
    const controller = cameraRef.current?.controller;
    const nextMin = controller?.minZoom ?? device?.minZoom ?? 1;
    const nextMax = controller?.maxZoom ?? device?.maxZoom ?? 1;
    setZoomBounds({ min: nextMin, max: nextMax });
  }, [cameraRef, device]);

  const handleZoomPreset = useCallback(
    (targetZoom: number) => {
      const clamped = clampCameraZoom(
        targetZoom,
        minZoom,
        maxZoom,
        PRACTICAL_MAX_ZOOM,
      );
      zoom.set(withTiming(clamped, { duration: ZOOM_ANIMATION_MS }));
      setDisplayZoom(Number(clamped.toFixed(1)));
    },
    [maxZoom, minZoom, zoom],
  );

  const toggleTorch = useCallback(() => {
    if (!canUseTorch) return;
    setTorchEnabled((prev) => !prev);
  }, [canUseTorch]);

  const handleFocusTap = useCallback((x: number, y: number) => {
    setFocusPoint({ x, y });
    setFocusKey((prev) => prev + 1);
  }, []);

  useEffect(() => {
    if (!focusPoint || focusKey === 0 || !device?.supportsFocusMetering) return;
    cameraRef.current
      ?.focusTo(
        { x: focusPoint.x, y: focusPoint.y },
        { responsiveness: 'snappy' },
      )
      .catch(() => {
        // 연속 탭으로 인한 포커스 취소/타임아웃은 정상 동작으로 무시
      });
  }, [cameraRef, device, focusKey, focusPoint]);

  const pinchGesture = useMemo(
    () =>
      Gesture.Pinch()
        .onBegin(() => {
          startZoom.set(zoom.get());
        })
        .onUpdate((e) => {
          const next = Math.min(
            cappedMaxZoom,
            Math.max(minZoom, startZoom.get() * e.scale),
          );
          zoom.set(next);
          scheduleOnRN(setDisplayZoom, Number(next.toFixed(1)));
        })
        .onEnd(() => {
          scheduleOnRN(setDisplayZoom, Number(zoom.get().toFixed(1)));
        }),
    [cappedMaxZoom, minZoom, startZoom, zoom],
  );

  const tapGesture = useMemo(
    () =>
      Gesture.Tap().onEnd((e) => {
        scheduleOnRN(handleFocusTap, e.x, e.y);
      }),
    [handleFocusTap],
  );

  return {
    zoom,
    displayZoom,
    zoomPresets,
    torchMode,
    canUseTorch,
    focusPoint,
    focusKey,
    handleZoomPreset,
    toggleTorch,
    handleFocusTap,
    syncZoomBounds,
    pinchGesture,
    tapGesture,
  };
};

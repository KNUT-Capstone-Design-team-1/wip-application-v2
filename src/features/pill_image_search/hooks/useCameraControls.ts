import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type RefObject,
} from 'react';
import { Platform } from 'react-native';
import { Gesture } from 'react-native-gesture-handler';
import { useSharedValue } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import type {
  CameraController,
  CameraDevice,
  CameraRef,
  TorchMode,
} from 'react-native-vision-camera';
import {
  clampCameraZoom,
  getSupportedZoomPresets,
} from '../utils/cameraZoomUtils';

const PRACTICAL_MAX_ZOOM = 5;
// VisionCamera v5 startZoomAnimation의 rate 단위가 OS별로 다름:
// Android는 ValueAnimator duration(ms), iOS는 AVFoundation ramp rate(초당 2배수 속도)
const ANDROID_ZOOM_ANIMATION_MS = 220;
const IOS_ZOOM_RAMP_RATE = 6;
const MIN_PINCH_ZOOM_DELTA = 0.015;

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
 * VisionCamera v5 명령형 CameraController 기반 줌(핀치 + 네이티브 startZoomAnimation 프리셋), 탭 투 포커스, 토치 제어 훅.
 * react-native-vision-camera-worklets 미설치 환경을 지원하면서도 JS rAF 루프와 과도한 displayZoom 리렌더를 제거합니다.
 */
export const useCameraControls = ({
  cameraRef,
  device,
  isFocused,
}: UseCameraControlsParams) => {
  const zoomShared = useSharedValue(1);
  const startZoom = useSharedValue(1);
  const lastAppliedZoom = useSharedValue(1);

  const activeControllerRef = useRef<CameraController | null>(null);
  const [activeController, setActiveController] =
    useState<CameraController | null>(null);
  const [hasToggledTorch, setHasToggledTorch] = useState(false);
  const [zoomBounds, setZoomBounds] = useState<{
    min: number;
    max: number;
  } | null>(null);
  const [displayZoom, setDisplayZoom] = useState(1);
  const [torchEnabled, setTorchEnabled] = useState(false);
  const [focusPoint, setFocusPoint] = useState<FocusPoint | null>(null);
  const [focusKey, setFocusKey] = useState(0);

  const effectiveController = isFocused ? activeController : null;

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
  // 세션 비활성/최초 진입 시 useTorchModeUpdater의 조기 CameraControl 호출 방지
  const cameraTorchMode: TorchMode | undefined =
    effectiveController && canUseTorch && (torchEnabled || hasToggledTorch)
      ? torchEnabled
        ? 'on'
        : 'off'
      : undefined;

  const syncZoomBounds = useCallback(() => {
    const controller = cameraRef.current?.controller;
    const nextMin = controller?.minZoom ?? device?.minZoom ?? 1;
    const nextMax = controller?.maxZoom ?? device?.maxZoom ?? 1;
    setZoomBounds({ min: nextMin, max: nextMax });
  }, [cameraRef, device]);

  const handleSessionStarted = useCallback(() => {
    const controller = cameraRef.current?.controller ?? null;
    activeControllerRef.current = controller;
    setActiveController(controller);

    if (controller) {
      const nextMin = controller.minZoom ?? device?.minZoom ?? 1;
      const nextMax = controller.maxZoom ?? device?.maxZoom ?? 1;
      setZoomBounds({ min: nextMin, max: nextMax });

      const initialZoom = clampCameraZoom(
        controller.zoom,
        nextMin,
        nextMax,
        PRACTICAL_MAX_ZOOM,
      );
      zoomShared.set(initialZoom);
      lastAppliedZoom.set(initialZoom);
      const rounded = Number(initialZoom.toFixed(1));
      setDisplayZoom((prev) => (prev === rounded ? prev : rounded));
    }
  }, [cameraRef, device, lastAppliedZoom, zoomShared]);

  const handleSessionStopped = useCallback(() => {
    activeControllerRef.current?.cancelZoomAnimation().catch(() => {});
    activeControllerRef.current = null;
    setActiveController(null);
    setTorchEnabled(false);
    setHasToggledTorch(false);
  }, []);

  const cancelPresetZoomAnimation = useCallback(() => {
    if (!effectiveController) return;
    effectiveController.cancelZoomAnimation().catch(() => {});
  }, [effectiveController]);

  const handleZoomPreset = useCallback(
    (targetZoom: number) => {
      if (!effectiveController) return;

      const to = clampCameraZoom(
        targetZoom,
        effectiveController.minZoom,
        effectiveController.maxZoom,
        PRACTICAL_MAX_ZOOM,
      );
      const from = zoomShared.get();

      zoomShared.set(to);
      lastAppliedZoom.set(to);
      const rounded = Number(to.toFixed(1));
      setDisplayZoom((prev) => (prev === rounded ? prev : rounded));

      if (Math.abs(to - from) < 0.001) {
        effectiveController.setZoom(to).catch(() => {});
        return;
      }

      const rate =
        Platform.OS === 'android'
          ? ANDROID_ZOOM_ANIMATION_MS
          : IOS_ZOOM_RAMP_RATE;
      effectiveController.startZoomAnimation(to, rate).catch(() => {});
    },
    [effectiveController, lastAppliedZoom, zoomShared],
  );

  const applyPinchZoom = useCallback(
    (nextZoom: number) => {
      if (!effectiveController) return;
      const clamped = clampCameraZoom(
        nextZoom,
        effectiveController.minZoom,
        effectiveController.maxZoom,
        PRACTICAL_MAX_ZOOM,
      );
      effectiveController.setZoom(clamped).catch(() => {});
      const rounded = Number(clamped.toFixed(1));
      setDisplayZoom((prev) => (prev === rounded ? prev : rounded));
    },
    [effectiveController],
  );

  const toggleTorch = useCallback(() => {
    if (!canUseTorch || !effectiveController) return;
    setHasToggledTorch(true);
    setTorchEnabled((prev) => !prev);
  }, [canUseTorch, effectiveController]);

  const handleFocusTap = useCallback(
    (x: number, y: number) => {
      if (!effectiveController) return;
      setFocusPoint({ x, y });
      setFocusKey((prev) => prev + 1);
    },
    [effectiveController],
  );

  useEffect(() => {
    if (
      !effectiveController ||
      !focusPoint ||
      focusKey === 0 ||
      !device?.supportsFocusMetering
    ) {
      return;
    }
    cameraRef.current
      ?.focusTo(
        { x: focusPoint.x, y: focusPoint.y },
        { responsiveness: 'snappy' },
      )
      .catch(() => {
        // 연속 탭으로 인한 포커스 취소/타임아웃은 정상 동작으로 무시
      });
  }, [cameraRef, device, effectiveController, focusKey, focusPoint]);

  const pinchGesture = useMemo(
    () =>
      Gesture.Pinch()
        .onBegin(() => {
          startZoom.set(zoomShared.get());
          scheduleOnRN(cancelPresetZoomAnimation);
        })
        .onUpdate((e) => {
          const next = Math.min(
            cappedMaxZoom,
            Math.max(minZoom, startZoom.get() * e.scale),
          );
          zoomShared.set(next);
          if (Math.abs(next - lastAppliedZoom.get()) >= MIN_PINCH_ZOOM_DELTA) {
            lastAppliedZoom.set(next);
            scheduleOnRN(applyPinchZoom, next);
          }
        })
        .onEnd(() => {
          const finalZoom = zoomShared.get();
          lastAppliedZoom.set(finalZoom);
          scheduleOnRN(applyPinchZoom, finalZoom);
        }),
    [
      applyPinchZoom,
      cancelPresetZoomAnimation,
      cappedMaxZoom,
      lastAppliedZoom,
      minZoom,
      startZoom,
      zoomShared,
    ],
  );

  const tapGesture = useMemo(
    () =>
      Gesture.Tap().onEnd((e) => {
        scheduleOnRN(handleFocusTap, e.x, e.y);
      }),
    [handleFocusTap],
  );

  return {
    displayZoom,
    zoomPresets,
    torchMode,
    cameraTorchMode,
    canUseTorch,
    focusPoint,
    focusKey,
    handleZoomPreset,
    toggleTorch,
    handleFocusTap,
    syncZoomBounds,
    handleSessionStarted,
    handleSessionStopped,
    pinchGesture,
    tapGesture,
  };
};

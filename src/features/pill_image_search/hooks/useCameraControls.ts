import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type RefObject,
} from 'react';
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
  easeOutCubic,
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
 * VisionCamera v5 명령형 CameraController 기반 줌(핀치 + rAF 프리셋), 탭 투 포커스, 토치 제어 훅.
 * worklets 미설치 환경을 지원하기 위해 `<Camera zoom={...} />` 바인딩 대신 세션 활성 이후 controller.setZoom을 호출합니다.
 */
export const useCameraControls = ({
  cameraRef,
  device,
  isFocused,
}: UseCameraControlsParams) => {
  const zoomShared = useSharedValue(1);
  const startZoom = useSharedValue(1);

  const [activeController, setActiveController] =
    useState<CameraController | null>(null);
  const [hasToggledTorch, setHasToggledTorch] = useState(false);
  const [presetRequest, setPresetRequest] = useState<{
    target: number;
    seq: number;
  } | null>(null);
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
      setDisplayZoom(Number(initialZoom.toFixed(1)));
    }
  }, [cameraRef, device, zoomShared]);

  const handleSessionStopped = useCallback(() => {
    setActiveController(null);
    setPresetRequest(null);
    setTorchEnabled(false);
    setHasToggledTorch(false);
  }, []);

  const handleZoomPreset = useCallback(
    (targetZoom: number) => {
      if (!effectiveController) return;
      setPresetRequest((prev) => ({
        target: targetZoom,
        seq: (prev?.seq ?? 0) + 1,
      }));
    },
    [effectiveController],
  );

  useEffect(() => {
    if (!presetRequest || !effectiveController) return;

    const from = zoomShared.get();
    const to = clampCameraZoom(
      presetRequest.target,
      effectiveController.minZoom,
      effectiveController.maxZoom,
      PRACTICAL_MAX_ZOOM,
    );

    let rafId: number | null = null;
    let cancelled = false;
    const startTime = Date.now();

    const step = () => {
      if (cancelled) return;

      const isImmediate = Math.abs(to - from) < 0.001;
      const progress = isImmediate
        ? 1
        : Math.min(1, (Date.now() - startTime) / ZOOM_ANIMATION_MS);
      const next = from + (to - from) * easeOutCubic(progress);
      const clampedNext = clampCameraZoom(
        next,
        effectiveController.minZoom,
        effectiveController.maxZoom,
        PRACTICAL_MAX_ZOOM,
      );

      zoomShared.set(clampedNext);
      effectiveController.setZoom(clampedNext).catch(() => {});
      setDisplayZoom(Number(clampedNext.toFixed(1)));

      if (progress < 1) {
        rafId = requestAnimationFrame(step);
      }
    };

    rafId = requestAnimationFrame(step);

    return () => {
      cancelled = true;
      if (rafId !== null) {
        cancelAnimationFrame(rafId);
      }
    };
  }, [effectiveController, presetRequest, zoomShared]);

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
      setDisplayZoom(Number(clamped.toFixed(1)));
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
          scheduleOnRN(setPresetRequest, null);
        })
        .onUpdate((e) => {
          const next = Math.min(
            cappedMaxZoom,
            Math.max(minZoom, startZoom.get() * e.scale),
          );
          zoomShared.set(next);
          scheduleOnRN(applyPinchZoom, next);
        })
        .onEnd(() => {
          scheduleOnRN(setDisplayZoom, Number(zoomShared.get().toFixed(1)));
        }),
    [applyPinchZoom, cappedMaxZoom, minZoom, startZoom, zoomShared],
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

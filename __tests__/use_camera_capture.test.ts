/// <reference types="jest" />
import { Platform } from 'react-native';
import { act, renderHook } from '@testing-library/react-native';
import type { CameraPhotoOutput } from 'react-native-vision-camera';
import { useCameraCapture } from '../src/features/pill_image_search/hooks/useCameraCapture';

const mockShowToast = jest.fn();

jest.mock('@hooks/use_toast', () => ({
  useToast: () => ({
    showToast: mockShowToast,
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

describe('useCameraCapture', () => {
  const originalPlatformOS = Object.getOwnPropertyDescriptor(Platform, 'OS');

  const setPlatformOS = (os: 'android' | 'ios') => {
    Object.defineProperty(Platform, 'OS', {
      value: os,
      configurable: true,
      writable: true,
    });
  };

  beforeEach(() => {
    jest.clearAllMocks();
  });

  afterEach(() => {
    if (originalPlatformOS) {
      Object.defineProperty(Platform, 'OS', originalPlatformOS);
    }
  });

  const createMockImage = (width: number, height: number) => {
    const dispose = jest.fn();
    const saveToTemporaryFileAsync = jest
      .fn()
      .mockResolvedValue('/tmp/pill_capture.jpg');
    const resizeAsync = jest.fn();
    const cropAsync = jest.fn();
    const rotateAsync = jest.fn();

    return {
      width,
      height,
      dispose,
      saveToTemporaryFileAsync,
      resizeAsync,
      cropAsync,
      rotateAsync,
    };
  };

  it('crops via cover geometry without rotateAsync and skips resize when within 1536px on Android', async () => {
    setPlatformOS('android');

    const rawImg = createMockImage(3024, 4032);
    const croppedImg = createMockImage(1107, 1107);
    rawImg.cropAsync.mockResolvedValue(croppedImg);

    const photoDispose = jest.fn();
    const photoOutput = {
      capturePhoto: jest.fn().mockResolvedValue({
        toImageAsync: jest.fn().mockResolvedValue(rawImg),
        dispose: photoDispose,
      }),
    } as unknown as CameraPhotoOutput;

    const onCapture = jest.fn();
    const onComplete = jest.fn();

    const { result } = renderHook(() =>
      useCameraCapture({
        photoOutput,
        viewfinderSize: { width: 390, height: 710 },
        guideRect: { x: 97.5, y: 257.5, width: 195, height: 195 },
        onCapture,
        onComplete,
      }),
    );

    await act(async () => {
      await result.current.capturePhoto();
    });

    expect(rawImg.rotateAsync).not.toHaveBeenCalled();
    expect(rawImg.cropAsync).toHaveBeenCalledWith(958, 1462, 2065, 2569);
    expect(croppedImg.resizeAsync).not.toHaveBeenCalled();
    expect(croppedImg.saveToTemporaryFileAsync).toHaveBeenCalledWith('jpg', 90);
    expect(onCapture).toHaveBeenCalledWith('file:///tmp/pill_capture.jpg');
    expect(onComplete).toHaveBeenCalledTimes(1);
    expect(croppedImg.dispose).toHaveBeenCalledTimes(1);
    expect(rawImg.dispose).toHaveBeenCalledTimes(1);
    expect(photoDispose).toHaveBeenCalledTimes(1);
  });

  it('resizes cropped image to 1536x1536 when cropped side exceeds targetImageSize', async () => {
    setPlatformOS('android');

    const rawImg = createMockImage(4032, 4032);
    const croppedImg = createMockImage(2016, 2016);
    const resizedImg = createMockImage(1536, 1536);

    rawImg.cropAsync.mockResolvedValue(croppedImg);
    croppedImg.resizeAsync.mockResolvedValue(resizedImg);

    const photoDispose = jest.fn();
    const photoOutput = {
      capturePhoto: jest.fn().mockResolvedValue({
        toImageAsync: jest.fn().mockResolvedValue(rawImg),
        dispose: photoDispose,
      }),
    } as unknown as CameraPhotoOutput;

    const onCapture = jest.fn();

    const { result } = renderHook(() =>
      useCameraCapture({
        photoOutput,
        viewfinderSize: { width: 400, height: 400 },
        guideRect: { x: 100, y: 100, width: 200, height: 200 },
        onCapture,
      }),
    );

    await act(async () => {
      await result.current.capturePhoto();
    });

    expect(rawImg.cropAsync).toHaveBeenCalledWith(1008, 1008, 3024, 3024);
    expect(croppedImg.resizeAsync).toHaveBeenCalledWith(1536, 1536);
    expect(resizedImg.saveToTemporaryFileAsync).toHaveBeenCalledWith('jpg', 90);
    expect(resizedImg.dispose).toHaveBeenCalledTimes(1);
    expect(croppedImg.dispose).toHaveBeenCalledTimes(1);
    expect(rawImg.dispose).toHaveBeenCalledTimes(1);
    expect(photoDispose).toHaveBeenCalledTimes(1);
  });

  it('normalizes image orientation via rotateAsync(0, false) on iOS and disposes all intermediate images', async () => {
    setPlatformOS('ios');

    const rawImg = createMockImage(3024, 4032);
    const normalizedImg = createMockImage(3024, 4032);
    const croppedImg = createMockImage(1107, 1107);

    rawImg.rotateAsync.mockResolvedValue(normalizedImg);
    normalizedImg.cropAsync.mockResolvedValue(croppedImg);

    const photoDispose = jest.fn();
    const photoOutput = {
      capturePhoto: jest.fn().mockResolvedValue({
        toImageAsync: jest.fn().mockResolvedValue(rawImg),
        dispose: photoDispose,
      }),
    } as unknown as CameraPhotoOutput;

    const onCapture = jest.fn();

    const { result } = renderHook(() =>
      useCameraCapture({
        photoOutput,
        viewfinderSize: { width: 390, height: 710 },
        guideRect: { x: 97.5, y: 257.5, width: 195, height: 195 },
        onCapture,
      }),
    );

    await act(async () => {
      await result.current.capturePhoto();
    });

    expect(rawImg.rotateAsync).toHaveBeenCalledWith(0, false);
    expect(rawImg.cropAsync).not.toHaveBeenCalled();
    expect(normalizedImg.cropAsync).toHaveBeenCalledWith(958, 1462, 2065, 2569);
    expect(onCapture).toHaveBeenCalledWith('file:///tmp/pill_capture.jpg');
    expect(croppedImg.dispose).toHaveBeenCalledTimes(1);
    expect(normalizedImg.dispose).toHaveBeenCalledTimes(1);
    expect(rawImg.dispose).toHaveBeenCalledTimes(1);
    expect(photoDispose).toHaveBeenCalledTimes(1);
  });
});

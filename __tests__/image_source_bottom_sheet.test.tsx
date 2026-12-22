/// <reference types="jest" />
import React from 'react';
import { act, render, fireEvent } from '@testing-library/react-native';
import ImageSourceBottomSheet from '../src/features/pill_image_search/components/organisms/ImageSourceBottomSheet';
import { useImageSourceBottomSheetStore } from '../src/features/pill_image_search/store/image_source_bottom_sheet_store';
import { usePillImageStore } from '../src/features/pill_image_search/store/pill_image_store';

const mockHandleSourceCamera = jest.fn();
const mockHandleSourcePick = jest.fn();
let latestOnCloseComplete: (() => void) | undefined;
let latestOnClose: (() => void) | undefined;

jest.mock('lucide-react-native', () => {
  const { View } = jest.requireActual('react-native');
  return {
    Camera: () => <View testID="icon-camera" />,
    Image: () => <View testID="icon-image" />,
    ChevronRight: () => <View testID="icon-chevron" />,
  };
});

jest.mock('@components/common/BaseBottomSheet', () => {
  const { View } = jest.requireActual('react-native');
  return {
    BaseBottomSheet: ({ visible, onClose, onCloseComplete, children }: any) => {
      latestOnClose = onClose;
      latestOnCloseComplete = onCloseComplete;
      if (!visible) return null;
      return <View testID="base-bottom-sheet">{children}</View>;
    },
  };
});

jest.mock(
  '../src/features/pill_image_search/hooks/usePillImageActions',
  () => ({
    usePillImageSourceActions: () => ({
      handleSourceCamera: mockHandleSourceCamera,
      handleSourcePick: mockHandleSourcePick,
    }),
  }),
);

describe('ImageSourceBottomSheet', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    latestOnClose = undefined;
    latestOnCloseComplete = undefined;
    usePillImageStore.getState().resetPillImages();
    useImageSourceBottomSheetStore.getState().closeSheet();
  });

  it('renders preserved copy for all source options and dynamic titles', () => {
    useImageSourceBottomSheetStore.getState().openSheet('front');
    const { getByText } = render(<ImageSourceBottomSheet />);

    expect(getByText('사진 추가하기')).toBeTruthy();
    expect(getByText('촬영하기')).toBeTruthy();
    expect(getByText('앨범에서 선택하기')).toBeTruthy();
    expect(getByText('앨범에 모든 사진이 표시되지 않았나요?')).toBeTruthy();
    expect(getByText('파일 탐색기에서 선택하기')).toBeTruthy();

    act(() => {
      usePillImageStore.getState().setFrontImage('file://front.jpg');
    });
    expect(getByText('앞면 사진 변경')).toBeTruthy();

    act(() => {
      useImageSourceBottomSheetStore.getState().openSheet('back');
    });
    expect(getByText('뒷면 사진 추가')).toBeTruthy();

    act(() => {
      usePillImageStore.getState().setBackImage('file://back.jpg');
    });
    expect(getByText('뒷면 사진 변경')).toBeTruthy();
  });

  it('closes sheet first and invokes handleSourceCamera only onCloseComplete', () => {
    useImageSourceBottomSheetStore.getState().openSheet('front');
    const { getByText } = render(<ImageSourceBottomSheet />);

    fireEvent.press(getByText('촬영하기'));

    expect(useImageSourceBottomSheetStore.getState().isSheetOpen).toBe(false);
    expect(mockHandleSourceCamera).not.toHaveBeenCalled();

    act(() => {
      latestOnCloseComplete?.();
    });
    expect(mockHandleSourceCamera).toHaveBeenCalledTimes(1);
    expect(mockHandleSourceCamera).toHaveBeenCalledWith('front');
  });

  it('invokes handleSourcePick for album and file only onCloseComplete', () => {
    useImageSourceBottomSheetStore.getState().openSheet('back');
    const { getByText } = render(<ImageSourceBottomSheet />);

    fireEvent.press(getByText('앨범에서 선택하기'));
    expect(mockHandleSourcePick).not.toHaveBeenCalled();
    act(() => {
      latestOnCloseComplete?.();
    });
    expect(mockHandleSourcePick).toHaveBeenCalledWith('album', 'back');

    act(() => {
      useImageSourceBottomSheetStore.getState().openSheet('front');
    });
    fireEvent.press(getByText('파일 탐색기에서 선택하기'));
    act(() => {
      latestOnCloseComplete?.();
    });
    expect(mockHandleSourcePick).toHaveBeenCalledWith('file', 'front');
  });

  it('does not run any pending action when closed by backdrop/back press without selecting an option', () => {
    useImageSourceBottomSheetStore.getState().openSheet('front');
    render(<ImageSourceBottomSheet />);

    act(() => {
      latestOnClose?.();
      latestOnCloseComplete?.();
    });

    expect(mockHandleSourceCamera).not.toHaveBeenCalled();
    expect(mockHandleSourcePick).not.toHaveBeenCalled();
  });
});

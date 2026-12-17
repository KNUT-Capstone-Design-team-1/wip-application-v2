/// <reference types="jest" />
import React from 'react';
import { act, render, fireEvent } from '@testing-library/react-native';
import { computePreviewSize } from '../src/features/pill_image_search/utils/previewLayoutUtils';
import ImagePreviewStage from '../src/features/pill_image_search/components/organisms/ImagePreviewStage';
import ImageSearchButton from '../src/features/pill_image_search/components/organisms/ImageSearchButton';
import { usePillImageStore } from '../src/features/pill_image_search/store/pill_image_store';
import { useImageSourceBottomSheetStore } from '../src/features/pill_image_search/store/image_source_bottom_sheet_store';

const mockHandleSearch = jest.fn();
const mockHandleImageRemove = jest.fn();

jest.mock('lucide-react-native', () => {
  const { View } = jest.requireActual('react-native');
  return {
    Plus: () => <View testID="icon-plus" />,
    X: () => <View testID="icon-x" />,
    ZoomIn: () => <View testID="icon-zoom-in" />,
  };
});

jest.mock('@components/common/CustomImage', () => {
  const { View } = jest.requireActual('react-native');
  return {
    Image: ({ source, testID }: any) => (
      <View
        testID={testID ?? 'custom-image'}
        accessibilityLabel={source?.uri}
      />
    ),
  };
});

jest.mock('@features/guide', () => {
  const { View } = jest.requireActual('react-native');
  return {
    GuideTarget: ({ children, style }: any) => (
      <View style={style}>{children}</View>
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
  };
});

jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, right: 0, bottom: 16, left: 0 }),
}));

jest.mock(
  '../src/features/pill_image_search/hooks/usePillImageActions',
  () => ({
    pillImageStoreActions: {
      handleImageRemove: (...args: unknown[]) => mockHandleImageRemove(...args),
    },
    usePillImageSearchAction: () => ({
      handleSearch: mockHandleSearch,
    }),
  }),
);

describe('previewLayoutUtils', () => {
  it('calculates square preview size within min/max bounds across screen sizes', () => {
    expect(
      computePreviewSize({
        availableWidth: 320,
        availableHeight: 240,
        dockAreaHeight: 70,
        minSize: 160,
        maxSize: 300,
      }),
    ).toBe(170);

    expect(
      computePreviewSize({
        availableWidth: 320,
        availableHeight: 200,
        dockAreaHeight: 70,
        minSize: 160,
        maxSize: 300,
      }),
    ).toBe(160);

    expect(
      computePreviewSize({
        availableWidth: 700,
        availableHeight: 600,
        dockAreaHeight: 70,
        minSize: 160,
        maxSize: 300,
      }),
    ).toBe(300);
  });
});

describe('ImagePreviewStage', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    usePillImageStore.getState().resetPillImages();
    useImageSourceBottomSheetStore.getState().closeSheet();
  });

  it('renders 0-image state with + empty card, clean dock labels, and opens front sheet on press', () => {
    const { getByText, queryByText } = render(<ImagePreviewStage />);

    expect(getByText('알약 사진')).toBeTruthy();
    expect(getByText('알약 사진을 등록해 주세요')).toBeTruthy();
    expect(getByText('앞면')).toBeTruthy();
    expect(getByText('뒷면(선택)')).toBeTruthy();
    expect(queryByText(/등록됨/)).toBeNull();
    expect(queryByText('탭하여 추가')).toBeNull();

    fireEvent.press(getByText('알약 사진을 등록해 주세요'));

    const sheet = useImageSourceBottomSheetStore.getState();
    expect(sheet.isSheetOpen).toBe(true);
    expect(sheet.targetSide).toBe('front');
  });

  it('renders 1-image state with zoom button, opens sheet on card press, opens detail modal on zoom press, and switches to back dock tab', () => {
    usePillImageStore.getState().setFrontImage('file://front.jpg');
    const { getByLabelText, getByText } = render(<ImagePreviewStage />);

    fireEvent.press(getByLabelText('앞면 사진 변경 또는 추가'));
    expect(useImageSourceBottomSheetStore.getState().isSheetOpen).toBe(true);
    expect(useImageSourceBottomSheetStore.getState().targetSide).toBe('front');

    act(() => {
      useImageSourceBottomSheetStore.getState().closeSheet();
    });

    fireEvent.press(getByLabelText('이미지 확대 보기'));
    expect(usePillImageStore.getState().detailViewerSide).toBe('front');
    expect(useImageSourceBottomSheetStore.getState().isSheetOpen).toBe(false);

    fireEvent.press(getByText('뒷면(선택)'));
    expect(usePillImageStore.getState().activeSide).toBe('back');
    expect(getByText('뒷면 사진을 등록해 주세요')).toBeTruthy();
  });

  it('renders 2-image state with front/back dock labels and switches activeSide', () => {
    usePillImageStore.getState().setPillImages({
      front: 'file://front.jpg',
      back: 'file://back.jpg',
    });
    const { getAllByText, getByText, queryByText } = render(
      <ImagePreviewStage />,
    );

    expect(queryByText('뒷면(선택)')).toBeNull();
    expect(getByText('뒷면')).toBeTruthy();
    expect(getAllByText('앞면').length).toBeGreaterThanOrEqual(1);

    fireEvent.press(getByText('뒷면'));
    expect(usePillImageStore.getState().activeSide).toBe('back');
  });
});

describe('ImageSearchButton', () => {
  beforeEach(() => {
    usePillImageStore.getState().resetPillImages();
  });

  it('disables when 0 images and enables when 1 or 2 images exist', () => {
    const { getByRole } = render(<ImageSearchButton />);
    expect(getByRole('button').props.accessibilityState?.disabled).toBe(true);

    act(() => {
      usePillImageStore.getState().setFrontImage('file://front.jpg');
    });
    expect(getByRole('button').props.accessibilityState?.disabled).toBe(false);

    act(() => {
      usePillImageStore.getState().setBackImage('file://back.jpg');
    });
    expect(getByRole('button').props.accessibilityState?.disabled).toBe(false);
  });
});

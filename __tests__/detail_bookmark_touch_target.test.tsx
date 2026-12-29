/// <reference types="jest" />
import React from 'react';
import { StyleSheet } from 'react-native';
import { render, fireEvent } from '@testing-library/react-native';
import PillBasicHeader from '../src/features/pill_search_result_detail/components/molecules/PillBasicHeader';
import { PillDetailContext } from '../src/features/pill_search_result_detail/contexts/pill_detail_context';
import { createPillDetailStore } from '../src/features/pill_search_result_detail/store/pill_detail_store';
import FunctionalFoodDetailScreen from '../src/features/functional_food_search/screens/FunctionalFoodDetailScreen';
import { px } from '../src/utils/responsive';

jest.mock('lucide-react-native', () => {
  const { View } = jest.requireActual('react-native');
  return {
    Bookmark: (props: Record<string, unknown>) => (
      <View testID="icon-bookmark" {...props} />
    ),
    Hospital: (props: Record<string, unknown>) => (
      <View testID="icon-hospital" {...props} />
    ),
  };
});

jest.mock('expo-linear-gradient', () => {
  const { View } = jest.requireActual('react-native');
  return {
    LinearGradient: (props: Record<string, unknown>) => <View {...props} />,
  };
});

jest.mock('@components/common/CustomImage', () => {
  const { View } = jest.requireActual('react-native');
  return {
    Image: (props: Record<string, unknown>) => <View {...props} />,
  };
});

jest.mock('expo-router', () => ({
  useLocalSearchParams: () => ({ reportNumber: '20240001' }),
  useFocusEffect: jest.fn(),
}));

jest.mock('@features/nearby_pharmacy/hooks/use_stock_inquiry', () => ({
  openStockInquiryModal: jest.fn(),
}));

jest.mock('@features/pill_save/services/pill_save_service', () => ({
  pillSaveService: {
    getPillSavedFolderIds: jest.fn().mockResolvedValue([]),
  },
}));

jest.mock(
  '../src/features/pill_search_result_detail/services/pill_detail_service',
  () => ({
    pillDetailService: {},
  }),
);

jest.mock('@features/pill_save/hooks/use_pill_box', () => ({
  usePillBox: () => ({
    savedFolderIds: [],
    isSaved: false,
    checkSavedStatus: jest.fn(),
    loading: false,
  }),
}));

jest.mock('@features/pill_save/components/organisms/FolderSelectModal', () => {
  const { View } = jest.requireActual('react-native');
  return function MockFolderSelectModal(props: { isVisible: boolean }) {
    return (
      <View
        testID="folder-select-modal"
        accessibilityState={{ expanded: props.isVisible }}
      />
    );
  };
});

jest.mock(
  '../src/features/functional_food_search/hooks/use_functional_food_detail',
  () => ({
    useFunctionalFoodDetail: () => ({
      data: {
        PRDLST_REPORT_NO: '20240001',
        PRDLST_NM: '테스트 오메가3',
        BSSH_NM: '테스트 제약',
        PRMS_DT: '20240101',
      },
      classifications: [],
      isLoading: false,
    }),
  }),
);

type TestNode = {
  type: unknown;
  props: { style?: unknown; hitSlop?: Record<string, number> };
  parent: TestNode | null;
};

const getHostAncestors = (node: TestNode | null): TestNode[] => {
  const ancestors: TestNode[] = [];
  let current = node?.parent ?? null;
  while (current) {
    if (typeof current.type === 'string') {
      ancestors.push(current);
    }
    current = current.parent;
  }
  return ancestors;
};

const findCommonHostAncestor = (a: TestNode, b: TestNode): TestNode | null => {
  const bAncestors = new Set(getHostAncestors(b));
  return getHostAncestors(a).find((node) => bAncestors.has(node)) ?? null;
};

describe('Detail screen bookmark button touch target', () => {
  const expectedHitSlop = {
    top: px(10),
    bottom: px(10),
    left: px(6),
    right: px(14),
  };

  it('applies unified hitSlop and px(12) action gap without overlapping stock inquiry hitSlop in PillBasicHeader', () => {
    const store = createPillDetailStore({ itemSeq: '19900001' });
    store.getState().setPillData({
      ITEM_SEQ: '19900001',
      ITEM_NAME: '타이레놀정500밀리그람(아세트아미노펜)',
    } as never);

    const { getByLabelText } = render(
      <PillDetailContext.Provider value={store}>
        <PillBasicHeader />
      </PillDetailContext.Provider>,
    );

    const bookmarkButton = getByLabelText('저장 폴더 선택');
    const stockInquiryButton = getByLabelText('약국 재고 문의');
    const actionButtonsRow = findCommonHostAncestor(
      bookmarkButton as unknown as TestNode,
      stockInquiryButton as unknown as TestNode,
    );
    const actionButtonsStyle = StyleSheet.flatten(
      actionButtonsRow?.props.style as never,
    );

    expect(bookmarkButton.props.hitSlop).toEqual(expectedHitSlop);
    expect(actionButtonsStyle?.gap).toBe(px(12));

    // 인접 버튼(재고 문의)의 우측 hitSlop과 북마크의 좌측 hitSlop이 간격을 넘지 않아야 한다.
    const stockRightHitSlop = stockInquiryButton.props.hitSlop?.right ?? 0;
    expect(
      stockRightHitSlop + bookmarkButton.props.hitSlop.left,
    ).toBeLessThanOrEqual(actionButtonsStyle.gap);

    fireEvent.press(bookmarkButton);
    expect(store.getState().isFolderModalVisible).toBe(true);
  });

  it('applies header minHeight and unifies hitSlop and action gap in FunctionalFoodDetailScreen', () => {
    const { getByLabelText, getByTestId } = render(
      <FunctionalFoodDetailScreen />,
    );

    const bookmarkButton = getByLabelText('저장 폴더 선택');
    const stockInquiryButton = getByLabelText('약국 재고 문의');
    const actionButtonsRow = findCommonHostAncestor(
      bookmarkButton as unknown as TestNode,
      stockInquiryButton as unknown as TestNode,
    );
    const productHeaderRow = getHostAncestors(actionButtonsRow)[0] ?? null;

    const actionButtonsStyle = StyleSheet.flatten(
      actionButtonsRow?.props.style as never,
    );
    const productHeaderStyle = StyleSheet.flatten(
      productHeaderRow?.props.style as never,
    );

    expect(bookmarkButton.props.hitSlop).toEqual(expectedHitSlop);
    expect(actionButtonsStyle?.gap).toBe(px(12));
    expect(productHeaderStyle?.minHeight).toBeGreaterThanOrEqual(px(44));

    const stockRightHitSlop = stockInquiryButton.props.hitSlop?.right ?? 0;
    expect(
      stockRightHitSlop + bookmarkButton.props.hitSlop.left,
    ).toBeLessThanOrEqual(actionButtonsStyle.gap);

    expect(
      getByTestId('folder-select-modal').props.accessibilityState.expanded,
    ).toBe(false);
    fireEvent.press(bookmarkButton);
    expect(
      getByTestId('folder-select-modal').props.accessibilityState.expanded,
    ).toBe(true);
  });
});

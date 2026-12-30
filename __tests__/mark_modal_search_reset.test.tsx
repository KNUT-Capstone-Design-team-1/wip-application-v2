/// <reference types="jest" />
import React from 'react';
import { act, fireEvent, render, waitFor } from '@testing-library/react-native';
import MarkSection from '../src/features/pill_identification_search/components/molecules/MarkSection';
import { markSearchService } from '../src/features/pill_identification_search/services/mark_search_service';
import { useMarkStore } from '../src/features/pill_identification_search/store/mark_store';
import { MarkData } from '../src/features/pill_identification_search/types/identification_mark_type';

const mockGetMarks = jest.fn();

jest.mock(
  '../src/features/pill_identification_search/services/mark_search_service',
  () => ({
    markSearchService: {
      getMarks: (...args: unknown[]) => mockGetMarks(...args),
      calculateTotalPages: (loadedCount: number) => {
        if (loadedCount === 0) return 0;
        const loadedPages = Math.ceil(loadedCount / 24);
        return loadedCount % 120 === 0 ? loadedPages + 5 : loadedPages;
      },
    },
  }),
);

jest.mock('@shopify/flash-list', () => {
  const ReactActual = jest.requireActual('react');
  const { View } = jest.requireActual('react-native');
  return {
    FlashList: ({
      data,
      renderItem,
      keyExtractor,
    }: {
      data: MarkData[];
      renderItem: ({
        item,
        index,
      }: {
        item: MarkData;
        index: number;
      }) => React.ReactNode;
      keyExtractor?: (item: MarkData, index: number) => string;
    }) =>
      ReactActual.createElement(
        View,
        { testID: 'mock-flash-list' },
        data.map((item, index) =>
          ReactActual.createElement(
            ReactActual.Fragment,
            { key: keyExtractor ? keyExtractor(item, index) : String(index) },
            renderItem({ item, index }),
          ),
        ),
      ),
  };
});

jest.mock('expo-image', () => {
  const ReactActual = jest.requireActual('react');
  const { View } = jest.requireActual('react-native');
  return {
    Image: (props: Record<string, unknown>) =>
      ReactActual.createElement(View, { testID: 'mock-expo-image', ...props }),
  };
});

jest.mock('lucide-react-native', () => {
  const ReactActual = jest.requireActual('react');
  const { View } = jest.requireActual('react-native');
  const createIcon = (name: string) => () =>
    ReactActual.createElement(View, { testID: `icon-${name}` });
  return {
    X: createIcon('x'),
    CircleX: createIcon('circle-x'),
    Search: createIcon('search'),
    ChevronLeft: createIcon('chevron-left'),
    ChevronRight: createIcon('chevron-right'),
  };
});

const ALL_MARKS: MarkData[] = [
  { code: 'M001', title: '별 모양', base64: 'data:image/png;base64,AAA' },
  { code: 'M002', title: '꽃 무늬', base64: 'data:image/png;base64,BBB' },
  { code: 'M003', title: '하트 마크', base64: 'data:image/png;base64,CCC' },
];

const FLOWER_MARKS: MarkData[] = [
  { code: 'M002', title: '꽃 무늬', base64: 'data:image/png;base64,BBB' },
];

describe('MarkModal 검색 후 전체 마크 복귀 (방안 A)', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    useMarkStore.getState().resetSelectedMark();
    mockGetMarks.mockImplementation(async (keyword: string) => {
      const trimmed = keyword.trim();
      if (!trimmed) return ALL_MARKS;
      if (trimmed === '꽃') return FLOWER_MARKS;
      return [];
    });
  });

  const openModal = async () => {
    const utils = render(<MarkSection />);
    fireEvent.press(utils.getByText('마크 선택하기'));
    await waitFor(() => {
      expect(utils.getByText('별 모양')).toBeTruthy();
      expect(utils.getByText('꽃 무늬')).toBeTruthy();
    });
    return utils;
  };

  it('검색창 X(초기화) 버튼을 누르면 검색어가 비워지고 전체 마크 목록으로 즉시 복원된다', async () => {
    const { getByPlaceholderText, getByLabelText, getByText, queryByText } =
      await openModal();

    const input = getByPlaceholderText('예) A~Z, 꽃, 동물 등');
    fireEvent.changeText(input, '꽃');
    fireEvent(input, 'submitEditing');

    await waitFor(() => {
      expect(getByText('꽃 무늬')).toBeTruthy();
      expect(queryByText('별 모양')).toBeNull();
    });

    // 초기 전체 목록은 캐시에서 복원되므로 추가 getMarks('') 호출 없이 즉시 복원
    const callsBeforeReset = mockGetMarks.mock.calls.length;
    fireEvent.press(getByLabelText('검색어 지우기'));

    await waitFor(() => {
      expect(getByText('별 모양')).toBeTruthy();
      expect(getByText('꽃 무늬')).toBeTruthy();
      expect(getByText('하트 마크')).toBeTruthy();
    });
    expect(input.props.value).toBe('');
    expect(mockGetMarks.mock.calls.length).toBe(callsBeforeReset);
  });

  it('검색어를 백스페이스로 모두 지우면 전체 마크 목록으로 자동 복원된다', async () => {
    const { getByPlaceholderText, getByText, queryByText } = await openModal();

    const input = getByPlaceholderText('예) A~Z, 꽃, 동물 등');
    fireEvent.changeText(input, '꽃');
    fireEvent(input, 'submitEditing');

    await waitFor(() => {
      expect(queryByText('별 모양')).toBeNull();
    });

    fireEvent.changeText(input, '');

    await waitFor(() => {
      expect(getByText('별 모양')).toBeTruthy();
      expect(getByText('하트 마크')).toBeTruthy();
    });
  });

  it('빈 검색어(공백 포함)로 검색을 실행해도 에러가 나지 않고 전체 마크 목록을 표시한다', async () => {
    const { getByPlaceholderText, getByText, queryByText } = await openModal();

    const input = getByPlaceholderText('예) A~Z, 꽃, 동물 등');
    fireEvent.changeText(input, '꽃');
    fireEvent(input, 'submitEditing');

    await waitFor(() => {
      expect(queryByText('별 모양')).toBeNull();
    });

    fireEvent.changeText(input, '   ');
    fireEvent(input, 'submitEditing');

    await waitFor(() => {
      expect(getByText('별 모양')).toBeTruthy();
      expect(getByText('꽃 무늬')).toBeTruthy();
    });
    expect(queryByText('검색어를 입력해주세요.')).toBeNull();
  });

  it('검색 적용 상태 배너의 전체 보기 버튼을 누르면 전체 마크 목록으로 복원된다', async () => {
    const { getByPlaceholderText, getByText, queryByText } = await openModal();

    const input = getByPlaceholderText('예) A~Z, 꽃, 동물 등');
    fireEvent.changeText(input, '꽃');
    fireEvent(input, 'submitEditing');

    await waitFor(() => {
      expect(getByText("'꽃' 검색 결과")).toBeTruthy();
      expect(getByText('전체 보기')).toBeTruthy();
    });

    fireEvent.press(getByText('전체 보기'));

    await waitFor(() => {
      expect(getByText('별 모양')).toBeTruthy();
      expect(queryByText("'꽃' 검색 결과")).toBeNull();
    });
  });

  it('검색 결과가 0건일 때 안내 문구와 전체 마크 보기 버튼이 표시되고 클릭 시 전체 목록으로 복원된다', async () => {
    const { getByPlaceholderText, getByText } = await openModal();

    const input = getByPlaceholderText('예) A~Z, 꽃, 동물 등');
    fireEvent.changeText(input, '존재하지않는마크');
    fireEvent(input, 'submitEditing');

    await waitFor(() => {
      expect(
        getByText("'존재하지않는마크'에 대한 검색 결과가 없습니다"),
      ).toBeTruthy();
      expect(getByText('전체 마크 보기')).toBeTruthy();
    });

    fireEvent.press(getByText('전체 마크 보기'));

    await waitFor(() => {
      expect(getByText('별 모양')).toBeTruthy();
      expect(getByText('꽃 무늬')).toBeTruthy();
    });
  });

  it('검색 후 입력창 텍스트만 변경하고 다음 배치를 로드할 때 적용된 검색어(appliedKeyword)로 페이징한다', async () => {
    const batch1: MarkData[] = Array.from({ length: 120 }, (_, i) => ({
      code: `F${i + 1}`,
      title: `꽃 ${i + 1}`,
      base64: `data:image/png;base64,F${i + 1}`,
    }));
    const batch2: MarkData[] = [
      { code: 'F121', title: '꽃 121', base64: 'data:image/png;base64,F121' },
    ];

    mockGetMarks.mockImplementation(
      async (keyword: string, batchPage: number) => {
        if (!keyword.trim()) return ALL_MARKS;
        if (keyword.trim() === '꽃' && batchPage === 1) return batch1;
        if (keyword.trim() === '꽃' && batchPage === 2) return batch2;
        return [];
      },
    );

    const { getByPlaceholderText, getByTestId, getByText } = await openModal();

    const input = getByPlaceholderText('예) A~Z, 꽃, 동물 등');
    fireEvent.changeText(input, '꽃');
    fireEvent(input, 'submitEditing');

    await waitFor(() => {
      expect(getByText('꽃 1')).toBeTruthy();
    });

    // 검색 실행 없이 입력창 텍스트만 변경
    fireEvent.changeText(input, '다른글자');

    // 다음 페이지 그룹(>) 버튼으로 batch 2(6페이지) 트리거
    fireEvent.press(getByTestId('icon-chevron-right'));

    await waitFor(() => {
      expect(mockGetMarks).toHaveBeenLastCalledWith('꽃', 2, 120);
    });
  });

  it('이전 검색 요청이 늦게 완료되더라도 초기화(전체 보기) 결과를 덮어쓰지 않는다', async () => {
    let resolveSlowSearch!: (value: MarkData[]) => void;

    mockGetMarks.mockImplementation((keyword: string) => {
      if (!keyword.trim()) return Promise.resolve(ALL_MARKS);
      return new Promise<MarkData[]>((resolve) => {
        resolveSlowSearch = resolve;
      });
    });

    const { getByPlaceholderText, getByLabelText, getByText } =
      await openModal();

    const input = getByPlaceholderText('예) A~Z, 꽃, 동물 등');
    fireEvent.changeText(input, '꽃');
    fireEvent(input, 'submitEditing');

    // 느린 검색 응답 전에 X 버튼으로 초기화
    fireEvent.press(getByLabelText('검색어 지우기'));

    await waitFor(() => {
      expect(getByText('별 모양')).toBeTruthy();
    });

    // 뒤늦게 이전 검색 응답이 도착해도 전체 목록이 유지되어야 함
    await act(async () => {
      resolveSlowSearch(FLOWER_MARKS);
    });

    expect(getByText('별 모양')).toBeTruthy();
    expect(getByText('하트 마크')).toBeTruthy();
    expect(markSearchService.getMarks).toBeDefined();
  });
});

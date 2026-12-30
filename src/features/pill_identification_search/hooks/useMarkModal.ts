import { useState, useCallback, useMemo, useRef } from 'react';
import { useMarkStore } from '../store/mark_store';
import { MarkData } from '../types/identification_mark_type';
import { markSearchService } from '../services/mark_search_service';
import {
  INITIAL_LOAD_COUNT,
  ITEMS_PER_PAGE,
} from '@features/pill_identification_search/constants/identificationSearch';
import logger from '@utils/logger';

// 식별 마크 선택 모달 상태 및 검색/페이징을 관리하는 커스텀 훅 (Presentation Layer)
export const useMarkModal = () => {
  const [modalState, setModalState] = useState(false);

  const [searchText, setSearchText] = useState('');
  const [appliedKeyword, setAppliedKeyword] = useState('');
  const [allMarkData, setAllMarkData] = useState<MarkData[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [currentPage, setCurrentPage] = useState(1);
  const [currentGroup, setCurrentGroup] = useState(0);

  // 모달 세션 동안 초기 전체 목록 첫 배치를 캐싱해 복원 시 재조회·깜빡임 방지
  const initialMarksCacheRef = useRef<MarkData[] | null>(null);
  // 비동기 검색/복원 경합 시 최신 요청 결과만 반영하기 위한 시퀀스 ID
  const requestIdRef = useRef(0);

  const selectedMarkCode = useMarkStore((s) => s.selectedMarkCode);
  const selectedMarkBase64 = useMarkStore((s) => s.selectedMarkBase64);
  const selectedMarkTitle = useMarkStore((s) => s.selectedMarkTitle);

  // 모달 상태 초기화
  const resetModalState = useCallback(() => {
    requestIdRef.current += 1;
    initialMarksCacheRef.current = null;
    setSearchText('');
    setAppliedKeyword('');
    setAllMarkData([]);
    setLoading(false);
    setError(null);
    setCurrentPage(1);
    setCurrentGroup(0);
  }, []);

  // 마크 모달 열기
  const openMarkModal = useCallback(() => {
    resetModalState();
    setModalState(true);
  }, [resetModalState]);

  // 마크 모달 닫기
  const closeMarkModal = useCallback(() => {
    setModalState(false);
  }, []);

  // 초기 마크 데이터 로드
  const loadInitialMarks = useCallback(async (keyword: string) => {
    const normalizedKeyword = keyword.trim();
    const requestId = ++requestIdRef.current;

    setLoading(true);
    setError(null);
    setAppliedKeyword(normalizedKeyword);
    setAllMarkData([]);
    setCurrentPage(1);
    setCurrentGroup(0);

    try {
      const result = await markSearchService.getMarks(
        normalizedKeyword,
        1,
        INITIAL_LOAD_COUNT,
      );

      if (requestId !== requestIdRef.current) return;

      if (normalizedKeyword === '') {
        initialMarksCacheRef.current = result;
      }

      setAllMarkData(result);
    } catch (e) {
      if (requestId !== requestIdRef.current) return;

      logger.error(`Failed to load initial mark data: ${e}`);
      setError('마크 검색에 실패했습니다.');
      setAllMarkData([]);
    } finally {
      if (requestId === requestIdRef.current) {
        setLoading(false);
      }
    }
  }, []);

  // 검색 초기화 및 전체 마크 목록 복원
  const handleResetSearch = useCallback(async () => {
    setSearchText('');
    setAppliedKeyword('');
    setError(null);
    setCurrentPage(1);
    setCurrentGroup(0);

    if (initialMarksCacheRef.current !== null) {
      requestIdRef.current += 1;
      setLoading(false);
      setAllMarkData(initialMarksCacheRef.current);
      return;
    }

    await loadInitialMarks('');
  }, [loadInitialMarks]);

  // 입력값 변경 핸들러 (검색 적용 상태에서 입력을 모두 지우면 전체 목록으로 자동 복원)
  const handleSearchTextChange = useCallback(
    (text: string) => {
      setSearchText(text);

      if (text === '' && (appliedKeyword !== '' || error !== null)) {
        void handleResetSearch();
      }
    },
    [appliedKeyword, error, handleResetSearch],
  );

  // 더 많은 마크 데이터 추가 로드
  const loadMoreData = useCallback(
    async (keyword: string, nextBatch: number) => {
      const requestId = requestIdRef.current;
      setLoading(true);

      try {
        const result = await markSearchService.getMarks(
          keyword,
          nextBatch,
          INITIAL_LOAD_COUNT,
        );

        if (requestId !== requestIdRef.current) return;

        if (result.length > 0) {
          setAllMarkData((prev) => [...prev, ...result]);
        }
      } catch (e) {
        if (requestId !== requestIdRef.current) return;

        logger.error(`Failed to load more mark data: ${e}`);
        setError('추가 마크 검색에 실패했습니다.');
      } finally {
        if (requestId === requestIdRef.current) {
          setLoading(false);
        }
      }
    },
    [],
  );

  // 검색어 기반 검색 실행 핸들러 (빈 검색어 제출 시 전체 마크 복원)
  const handleSearch = useCallback(async () => {
    const trimmedKeyword = searchText.trim();

    if (!trimmedKeyword) {
      await handleResetSearch();
      return;
    }

    await loadInitialMarks(trimmedKeyword);
  }, [searchText, handleResetSearch, loadInitialMarks]);

  // 마크 선택 핸들러
  const handleMarkSelect = useCallback((mark: MarkData) => {
    useMarkStore.getState().setSelectedMark(mark);
  }, []);

  // 선택된 마크 삭제 핸들러
  const deleteSelectedMark = useCallback(() => {
    useMarkStore.getState().resetSelectedMark();
  }, []);

  // 페이지 변경 핸들러
  const handlePageChange = useCallback(
    async (newPage: number) => {
      setCurrentPage(newPage);

      const maxLoadedPage = Math.ceil(allMarkData.length / ITEMS_PER_PAGE);

      const shouldLoadMore =
        newPage > maxLoadedPage &&
        allMarkData.length % INITIAL_LOAD_COUNT === 0;

      if (shouldLoadMore) {
        const nextBatch =
          Math.ceil(allMarkData.length / INITIAL_LOAD_COUNT) + 1;

        await loadMoreData(appliedKeyword, nextBatch);
      }
    },
    [allMarkData.length, appliedKeyword, loadMoreData],
  );

  // 페이지 그룹 변경 핸들러 (> 또는 < 클릭 시)
  const handleGroupChange = useCallback(
    async (newGroup: number) => {
      setCurrentGroup(newGroup);

      const newPage = newGroup * 5 + 1;
      setCurrentPage(newPage);

      const maxLoadedPage = Math.ceil(allMarkData.length / ITEMS_PER_PAGE);

      if (newPage > maxLoadedPage) {
        const nextBatch =
          Math.ceil(allMarkData.length / INITIAL_LOAD_COUNT) + 1;

        await loadMoreData(appliedKeyword, nextBatch);
      }
    },
    [allMarkData.length, appliedKeyword, loadMoreData],
  );

  // 현재 페이지에 표시할 마크 데이터 슬라이스
  const markDataList = useMemo(() => {
    const startIndex = (currentPage - 1) * ITEMS_PER_PAGE;
    return allMarkData.slice(startIndex, startIndex + ITEMS_PER_PAGE);
  }, [allMarkData, currentPage]);

  // 총 페이지 수 계산
  const totalPages = useMemo(() => {
    return markSearchService.calculateTotalPages(allMarkData.length);
  }, [allMarkData.length]);

  // 마크 선택 여부 플래그
  const hasSelectedMark = selectedMarkBase64 !== '';

  return {
    modalState,
    openMarkModal,
    closeMarkModal,
    selectedMarkCode,
    selectedMarkBase64,
    selectedMarkTitle,
    hasSelectedMark,
    deleteSelectedMark,
    searchText,
    appliedKeyword,
    setSearchText: handleSearchTextChange,
    markDataList,
    loading,
    error,
    handleSearch,
    handleResetSearch,
    handleMarkSelect,
    loadInitialMarks,
    currentPage,
    totalPages,
    currentGroup,
    handlePageChange,
    handleGroupChange,
  };
};

import { useCallback, useEffect, useRef, useState } from 'react';
import { FunctionalFoodQuery } from '@services/database/queries';
import type {
  IHealthFunctionalFoodRawMaterial,
  TFunctionalFoodSearchParam,
} from '@services/database/types';
import { useToast } from '@hooks/use_toast';
import logger from '@utils/logger';

const PAGE_LIMIT = 30;

interface ISubmittedQuery {
  params: TFunctionalFoodSearchParam;
  seq: number;
}

const INITIAL_QUERY: ISubmittedQuery = {
  params: { keyword: '', manufacturer: '', productForm: '' },
  seq: 0,
};

/** 마지막으로 제출한 검색 조건으로 페이지를 이어 읽고 오래된 응답은 무시한다. */
export const useFunctionalFoodSearch = () => {
  const { showToast } = useToast();
  const nameKeywordRef = useRef<string>('');
  const manufacturerRef = useRef<string>('');
  const [selectedCategory, setSelectedCategory] = useState('');
  const [submittedQuery, setSubmittedQuery] =
    useState<ISubmittedQuery>(INITIAL_QUERY);
  const [items, setItems] = useState<IHealthFunctionalFoodRawMaterial[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [page, setPage] = useState(1);
  // 초기 마운트부터 기본 검색이 실행되므로 true로 시작해 빈 목록 깜빡임 방지
  const [isLoading, setIsLoading] = useState(true);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const requestId = useRef(0);
  const pending = useRef(false);
  const hasMore = items.length < totalCount;

  useEffect(() => {
    const id = ++requestId.current;
    pending.current = true;

    Promise.all([
      FunctionalFoodQuery.getFunctionalFoods(submittedQuery.params, {
        page: 1,
        limit: PAGE_LIMIT,
      }),
      FunctionalFoodQuery.getFunctionalFoodsCount(submittedQuery.params),
    ])
      .then(([list, count]) => {
        if (id !== requestId.current) return;
        setItems(list);
        setTotalCount(count);
        setPage(1);
      })
      .catch((error) => {
        if (id !== requestId.current) return;
        logger.error('[FUNCTIONAL-FOOD-SEARCH] ' + String(error));
        showToast({
          type: 'error',
          message: '검색에 실패했습니다. 잠시 후 다시 시도해 주세요.',
        });
        setItems([]);
        setTotalCount(0);
      })
      .finally(() => {
        if (id === requestId.current) {
          pending.current = false;
          setIsLoading(false);
        }
      });

    return () => {
      requestId.current += 1;
    };
  }, [submittedQuery, showToast]);

  const submitSearch = useCallback(
    (keyword: string, mfg: string, productForm: string) => {
      setIsLoading(true);
      setIsLoadingMore(false);
      // seq를 증가시켜 동일 조건 재검색(에러 후 재시도 포함)도 Effect를 트리거
      setSubmittedQuery((prev) => ({
        params: {
          keyword: keyword.trim(),
          manufacturer: mfg.trim(),
          productForm,
        },
        seq: prev.seq + 1,
      }));
    },
    [],
  );

  const loadMore = useCallback(async () => {
    if (pending.current || !hasMore || isLoading) return;
    pending.current = true;
    setIsLoadingMore(true);
    const id = requestId.current;
    try {
      const list = await FunctionalFoodQuery.getFunctionalFoods(
        submittedQuery.params,
        { page: page + 1, limit: PAGE_LIMIT },
      );
      if (id !== requestId.current) return;
      setItems((previous) => [...previous, ...list]);
      setPage(page + 1);
    } catch (error) {
      logger.error('[FUNCTIONAL-FOOD-SEARCH] ' + String(error));
    } finally {
      if (id === requestId.current) {
        pending.current = false;
        setIsLoadingMore(false);
      }
    }
  }, [hasMore, isLoading, page, submittedQuery.params]);

  const onChangeNameKeyword = useCallback((text: string) => {
    nameKeywordRef.current = text;
  }, []);

  const onChangeManufacturer = useCallback((text: string) => {
    manufacturerRef.current = text;
  }, []);

  const onSubmitSearch = useCallback(() => {
    submitSearch(
      nameKeywordRef.current,
      manufacturerRef.current,
      selectedCategory,
    );
  }, [submitSearch, selectedCategory]);

  const onSelectCategory = useCallback(
    (category: string) => {
      const nextCategory = selectedCategory === category ? '' : category;
      setSelectedCategory(nextCategory);
      submitSearch(
        nameKeywordRef.current,
        manufacturerRef.current,
        nextCategory,
      );
    },
    [submitSearch, selectedCategory],
  );

  return {
    onChangeNameKeyword,
    onChangeManufacturer,
    selectedCategory,
    items,
    totalCount,
    isLoading,
    isLoadingMore,
    hasMore,
    onSubmitSearch,
    onSelectCategory,
    loadMore,
  };
};

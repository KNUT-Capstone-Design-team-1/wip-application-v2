import { useCallback, useEffect, useRef, useState } from 'react';
import { Keyboard, type TextInputInstance } from 'react-native';
import { useStore } from 'zustand';
import { useToast } from '@hooks/use_toast';
import type { KeywordSearchRequest } from '../types/keyword_navigation_type';
import { useKeywordNavigationContext } from './use_keyword_navigation_context';

// 검색 입력·실행과 키워드 클릭 요청을 한 흐름으로 관리한다.
export const useDetailFind = () => {
  const { store, controller } = useKeywordNavigationContext();
  const { showToast } = useToast();
  const searchRequest = useStore(store, (state) => state.searchRequest);
  const inputRef = useRef<TextInputInstance>(null);
  const [autoFocus] = useState(() => !searchRequest); // lazy initializer
  const [query, setQuery] = useState(searchRequest?.query ?? '');
  const queryRef = useRef(query);
  const activeSearch = useRef<KeywordSearchRequest | null>(null);

  // 이전 검색 응답과 진행 중인 인덱스 이동을 무효화한다.
  const cancel = useCallback(() => {
    activeSearch.current = null;
    controller.cancel();
  }, [controller]);

  const search = useCallback(
    async (submittedQuery: string, fromStart = false) => {
      // 제출·키워드 터치·중복 요청 모두 검색 진입 시 키보드와 포커스를 해제한다.
      Keyboard.dismiss();
      const text = submittedQuery.replace(/[\r\n]/g, '');
      const value = text.trim();
      const shouldSkipSearch =
        !value || (!fromStart && activeSearch.current?.query === value);

      if (shouldSkipSearch) {
        return;
      }

      // React 상태보다 최신인 네이티브 제출 문자열을 먼저 반영한다.
      const request = { query: value };
      activeSearch.current = request;
      queryRef.current = text;
      setQuery(text);
      store.getState().setSearchQuery(value);

      try {
        const count = await controller.jump(value, fromStart);
        const isStaleSearch = activeSearch.current !== request;

        if (isStaleSearch) {
          return;
        }

        const hasNoResults = count === 0;

        if (hasNoResults) {
          showToast({
            message: '일치하는 단어가 없습니다.',
            duration: 2500,
          });
        }
      } finally {
        const isCurrentSearch = activeSearch.current === request;

        if (isCurrentSearch) {
          activeSearch.current = null;
        }
      }
    },
    [store, controller, showToast],
  );

  const updateQuery = useCallback(
    (value: string) => {
      // 통합검색과 동일하게 엔터가 입력 문자열에 포함된 경우도 즉시 검색한다.
      const hasSubmittedLineBreak = /[\r\n]/.test(value);

      if (hasSubmittedLineBreak) {
        void search(value);

        return;
      }

      // 제출·포커스 해제 후 전달되는 동일한 값은 진행 중인 검색을 취소하지 않는다.
      const isUnchangedQuery = value === queryRef.current;

      if (isUnchangedQuery) {
        return;
      }

      queryRef.current = value;
      cancel();
      setQuery(value);
      // 입력을 비웠을 때만 즉시 하이라이트를 해제해 타이핑 중 전체 문단·표 리렌더 방지
      if (!value.trim() && store.getState().searchQuery !== '') {
        store.getState().setSearchQuery('');
      }
    },
    [cancel, store, search],
  );

  useEffect(() => {
    const input = inputRef.current;
    const subscription = Keyboard.addListener('keyboardDidHide', () => {
      inputRef.current?.blur();
    });

    return () => {
      cancel();
      subscription.remove();
      input?.blur();
      Keyboard.dismiss();
    };
  }, [cancel]);

  useEffect(() => {
    const hasNoSearchRequest = !searchRequest;

    if (hasNoSearchRequest) {
      return;
    }

    void search(searchRequest.query, true);
  }, [searchRequest, search]);

  return { inputRef, autoFocus, query, search, updateQuery };
};

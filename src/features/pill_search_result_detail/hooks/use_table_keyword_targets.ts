import { useCallback, useEffect, useMemo, useRef } from 'react';
import type { ViewInstance } from 'react-native';
import WebView from 'react-native-webview';
import { useKeywordNavigationContext } from './use_keyword_navigation_context';
import type { KeywordTarget } from '../types/keyword_navigation_type';
import type { TableKeywordMatch } from '../types/table_webview_type';
import {
  createTableLoadState,
  TableLoadError,
} from '../utils/table_load_state';
import { hasTableKeywords } from '../utils/table_webview_html';

// 표의 네이티브 좌표·준비 상태 관리.
export const useTableKeywordTargets = (
  html: string,
  documentId: string,
  searchKey: string,
  targetId?: string,
) => {
  const {
    controller: { register },
  } = useKeywordNavigationContext();
  const wrapper = useRef<ViewInstance>(null);
  const webView = useRef<WebView<Record<string, unknown>>>(null);
  // 최신 검색 1세대 결과만 단일 참조로 덮어써 검색 반복 시 메모리 증가(O(1))를 방지한다.
  const matchesRef = useRef<TableKeywordMatch[]>([]);
  // 문서 또는 검색어가 바뀌면 대기 상태도 새 세대의 객체로 분리한다.
  const readiness = useMemo(
    () => createTableLoadState(),
    // 문서·검색어 세대가 바뀔 때만 준비 상태를 초기화한다.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [documentId, searchKey],
  );

  // 현재 표의 검색 결과 측정.
  const measureTargets = useCallback(
    (searchKeywords: readonly string[]): Promise<KeywordTarget[]> =>
      new Promise((resolve) => {
        const nativeWrapper = wrapper.current;
        const cannotMeasure = !nativeWrapper || !targetId;

        if (cannotMeasure) {
          resolve([]);

          return;
        }

        nativeWrapper.measureInWindow((_x, y) => {
          const currentMatches = matchesRef.current;
          const targets = currentMatches
            .filter((match) =>
              match.keywords.some((keyword) =>
                searchKeywords.includes(keyword),
              ),
            )
            .sort((a, b) => a.y - b.y || a.x - b.x || a.index - b.index)
            .map((match) => ({
              id: targetId + ':' + match.index,
              keywords: match.keywords,
              y: y + match.y,
              reveal: () =>
                webView.current?.injectJavaScript(
                  'window.scrollTo(' +
                    Math.max(0, match.x - 16) +
                    ', 0); true;',
                ),
            }));
          resolve(targets);
        });
      }),
    [targetId],
  );

  useEffect(() => {
    const hasNoTarget = !targetId;

    if (hasNoTarget) {
      return;
    }

    return register(targetId, async (searchKeywords, prepareOnly) => {
      if (prepareOnly) {
        const hasRelevantKeywords = hasTableKeywords(html, searchKeywords);

        if (!hasRelevantKeywords) {
          return [];
        }

        const result = await readiness.wait();
        const isNotReady = result !== 'ready';

        if (isNotReady) {
          throw new TableLoadError(result);
        }

        return [];
      }

      return measureTargets(searchKeywords);
    });
  }, [html, targetId, register, readiness, measureTargets]);

  useEffect(() => {
    return () => {
      readiness.cancel();
    };
  }, [readiness]);

  useEffect(() => {
    return () => {
      matchesRef.current = [];
    };
  }, [documentId]);

  const updateMatches = useCallback((items: TableKeywordMatch[]) => {
    matchesRef.current = items;
  }, []);

  return {
    wrapper,
    webView,
    updateMatches,
    complete: readiness.complete,
    fail: readiness.fail,
  };
};

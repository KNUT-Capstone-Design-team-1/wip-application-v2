import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { Platform } from 'react-native';
import type { WebViewMessageEvent } from 'react-native-webview';
import { useTableKeywordTargets } from './use_table_keyword_targets';
import {
  buildTableHighlightCommand,
  buildTableSearchCommand,
} from '../utils/table_keyword_script';
import { buildTableWebViewHtml } from '../utils/table_webview_html';
import { parseTableWebViewMessage } from '../utils/table_webview_message';

let tableDocumentSequence = 0;

interface PendingTableSearch {
  documentId: string;
  version: number;
  keywords: readonly string[];
}

// 표 문서·높이 상태와 브라우저 메시지 연결.
export const useTableWebView = (
  html: string,
  keywords: string[],
  targetId?: string,
) => {
  const [height, setHeight] = useState(100);
  // documentId와 source를 html에만 묶어 검색어 변경 시 WebView 파괴·깜빡임을 차단한다(F-07).
  const document = useMemo(() => {
    const documentId = 'pill-table-' + ++tableDocumentSequence;

    return {
      documentId,
      source: {
        html: buildTableWebViewHtml(html, Platform.OS, documentId),
      },
    };
  }, [html]);
  const { documentId, source } = document;
  const searchKey = useMemo(() => keywords.join('\u0000'), [keywords]);

  const currentDocumentId = useRef(documentId);
  const isWebViewReadyRef = useRef(false);
  const searchVersionRef = useRef(0);
  const latestKeywordsRef = useRef<readonly string[]>(keywords);
  const activeKeywordsRef = useRef<readonly string[]>(keywords);
  const pendingSearchRef = useRef<PendingTableSearch | null>(null);

  useLayoutEffect(() => {
    latestKeywordsRef.current = keywords;
  });

  const { wrapper, webView, updateMatches, complete, fail } =
    useTableKeywordTargets(html, documentId, searchKey, targetId);

  // 새 html 문서로 바뀌면 로드 완료·대기 큐를 초기화한다.
  useEffect(() => {
    currentDocumentId.current = documentId;
    isWebViewReadyRef.current = false;
    pendingSearchRef.current = null;
  }, [documentId]);

  // 검색어 변경 시 WebView를 재생성하지 않고 JS 주입으로 인플레이스 하이라이트만 갱신한다.
  useEffect(() => {
    const version = ++searchVersionRef.current;
    const nextKeywords = latestKeywordsRef.current;
    activeKeywordsRef.current = nextKeywords;

    if (!isWebViewReadyRef.current) {
      // 로드 완료 전 요청은 최신 1건만 보관해 ready 수신 시 즉시 반영(SE-09)
      pendingSearchRef.current = {
        documentId,
        version,
        keywords: nextKeywords,
      };

      return;
    }

    pendingSearchRef.current = null;
    webView.current?.injectJavaScript(
      buildTableSearchCommand(documentId, version, nextKeywords),
    );
  }, [documentId, searchKey, webView]);

  // WebView 메시지를 받아 강조·탐색·높이 상태에 반영한다.
  const onMessage = useCallback(
    (event: WebViewMessageEvent) => {
      const message = parseTableWebViewMessage(
        event.nativeEvent.data,
        currentDocumentId.current,
      );
      const isStaleDocument = currentDocumentId.current !== documentId;

      if (isStaleDocument) {
        return;
      }

      switch (message.type) {
        case 'ready': {
          isWebViewReadyRef.current = true;
          const pending = pendingSearchRef.current;

          if (pending && pending.documentId === documentId) {
            pendingSearchRef.current = null;
            webView.current?.injectJavaScript(
              buildTableSearchCommand(
                pending.documentId,
                pending.version,
                pending.keywords,
              ),
            );
          }

          return;
        }

        case 'textNodes': {
          if (message.searchVersion !== searchVersionRef.current) {
            return;
          }

          webView.current?.injectJavaScript(
            buildTableHighlightCommand(
              message.nodes,
              activeKeywordsRef.current,
              message.documentId,
              message.searchVersion,
            ),
          );

          return;
        }

        case 'matches': {
          if (message.searchVersion !== searchVersionRef.current) {
            return;
          }

          updateMatches(message.matches);

          return;
        }

        case 'height': {
          // 높이가 동일하면 state 업데이트를 생략해 불필요 리렌더·레이아웃 점프 방지
          setHeight((previous) =>
            previous === message.height ? previous : message.height,
          );

          if (message.searchVersion === searchVersionRef.current) {
            complete();
          }

          return;
        }

        default: {
          return;
        }
      }
    },
    [documentId, updateMatches, complete, webView],
  );

  // 표 로딩 실패 시 검색 결과를 비우고 진행 중인 대기를 해제한다.
  const onLoadError = useCallback(() => {
    const isStaleDocument = currentDocumentId.current !== documentId;

    if (isStaleDocument) {
      return;
    }

    isWebViewReadyRef.current = false;
    pendingSearchRef.current = null;
    updateMatches([]);
    fail();
  }, [documentId, updateMatches, fail]);

  return {
    documentId,
    height,
    source,
    wrapper,
    webView,
    onMessage,
    onLoadError,
  };
};

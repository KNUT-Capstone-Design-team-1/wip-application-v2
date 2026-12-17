import type {
  TableTextNode,
  TableTextMatches,
} from '../types/table_webview_type';
import { findKeywordMatches } from './keyword_matches';

const serializeForInlineScript = (value: unknown): string =>
  JSON.stringify(value).replace(/</g, '\\u003c');

// 검색어 변경 시 WebView를 재생성하지 않고 DOM 인플레이스 하이라이트만 갱신하는 스크립트.
// WebView는 별도 실행 환경이므로 실행할 JavaScript 소스를 문자열로 전달한다.
export const buildTableKeywordScript = (documentId: string): string => {
  return String.raw`
const documentId = ${serializeForInlineScript(documentId)};
let textNodes = [];
let activeSearchVersion = 0;

// 기존 하이라이트를 언래핑하고 인접 텍스트 노드를 재병합해 다음 검색 누락을 방지한다(SE-09).
function clearHighlights() {
  const root = document.getElementById('table-content');
  if (!root) {
    textNodes = [];
    return;
  }

  const marks = root.querySelectorAll('mark.pill-keyword');
  for (const mark of marks) {
    mark.replaceWith(document.createTextNode(mark.textContent || ''));
  }

  root.normalize();
  textNodes = [];
}

// 검색 가능한 텍스트 노드 수집.
function collectTextNodes() {
  const root = document.getElementById('table-content') || document.body;
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  const nodes = [];
  let node;

  while ((node = walker.nextNode())) {
    const parent = node.parentElement;
    const isExcludedElement =
      !parent || /^(SCRIPT|STYLE)$/.test(parent.tagName);
    if (isExcludedElement) {
      continue;
    }

    nodes.push(node);
  }

  return nodes;
}

// 공통 매처가 정한 강조 구간의 표 좌표 측정.
function measureMatch(node, match, index) {
  const range = document.createRange();
  range.setStart(node, match.start);
  range.setEnd(node, match.end);
  const rect = range.getBoundingClientRect();

  return {
    keyword: match.keyword, keywords: match.keywords,
    y: rect.top + window.scrollY, x: rect.left + window.scrollX, index
  };
}

// 표 자체 높이 전송.
function sendHeight(searchVersion) {
  const content = document.getElementById('table-content');
  if (!content) {
    return;
  }

  const height = Math.ceil(content.getBoundingClientRect().height);
  window.ReactNativeWebView.postMessage(
    JSON.stringify({ type: 'height', documentId, searchVersion, height })
  );
}

// 겹치지 않는 문구 강조.
function highlightNode(node, found) {
  const hasMatches = found.length > 0;
  if (!hasMatches) {
    return;
  }

  const text = node.textContent;
  const fragment = document.createDocumentFragment();
  let from = 0;

  for (const match of found) {
    fragment.appendChild(document.createTextNode(text.slice(from, match.start)));
    const mark = document.createElement('mark');
    mark.className = 'pill-keyword';
    mark.textContent = text.slice(match.start, match.end);
    fragment.appendChild(mark);
    from = match.end;
  }

  fragment.appendChild(document.createTextNode(text.slice(from)));
  node.parentNode.replaceChild(fragment, node);
}

// DOM 텍스트를 정규화한 뒤 검색 후보만 네이티브 공통 매처로 전달한다.
window.runKeywordSearch = function (sourceId, searchVersion, nextKeywords) {
  if (sourceId !== documentId) {
    return;
  }

  activeSearchVersion = searchVersion;
  clearHighlights();

  const validKeywords = Array.isArray(nextKeywords)
    ? nextKeywords.filter(Boolean)
    : [];

  if (validKeywords.length === 0) {
    window.ReactNativeWebView.postMessage(
      JSON.stringify({ type: 'matches', documentId, searchVersion, matches: [] })
    );
    sendHeight(searchVersion);
    return;
  }

  textNodes = collectTextNodes();
  const lowered = validKeywords.map((keyword) => keyword.toLowerCase());
  const nodes = textNodes
    .map((node, index) => ({ index, text: node.textContent || '' }))
    .filter((node) => {
      const lowerText = node.text.toLowerCase();
      return lowered.some((keyword) => lowerText.includes(keyword));
    });

  if (nodes.length === 0) {
    textNodes = [];
    window.ReactNativeWebView.postMessage(
      JSON.stringify({ type: 'matches', documentId, searchVersion, matches: [] })
    );
    sendHeight(searchVersion);
    return;
  }

  window.ReactNativeWebView.postMessage(
    JSON.stringify({ type: 'textNodes', documentId, searchVersion, nodes })
  );
};

// 같은 공통 매칭 결과로 강조와 이동 좌표를 함께 만든다.
window.applyKeywordMatches = function (sourceId, searchVersion, groups) {
  if (sourceId !== documentId || searchVersion !== activeSearchVersion) {
    return;
  }

  const matches = [];

  for (const group of groups) {
    const node = textNodes[group.index];
    const hasTextNode = Boolean(node && node.parentNode);
    if (!hasTextNode) {
      continue;
    }

    for (const match of group.matches) {
      matches.push(measureMatch(node, match, matches.length));
    }
    highlightNode(node, group.matches);
  }

  // 하이라이트 완료 후 텍스트 노드 배열 참조를 해제해 메모리 점유 방지
  textNodes = [];
  window.ReactNativeWebView.postMessage(
    JSON.stringify({ type: 'matches', documentId, searchVersion, matches })
  );
  requestAnimationFrame(function () {
    sendHeight(searchVersion);
  });
};

window.onload = function () {
  sendHeight(0);
  window.ReactNativeWebView.postMessage(
    JSON.stringify({ type: 'ready', documentId })
  );
};
window.addEventListener('resize', function () {
  sendHeight(activeSearchVersion);
});
`;
};

// 로드된 표 WebView에 인플레이스 검색·초기화를 요청한다.
export const buildTableSearchCommand = (
  documentId: string,
  searchVersion: number,
  keywords: readonly string[],
): string => {
  return (
    'window.runKeywordSearch && window.runKeywordSearch(' +
    serializeForInlineScript(documentId) +
    ', ' +
    String(searchVersion) +
    ', ' +
    serializeForInlineScript(keywords) +
    '); true;'
  );
};

// 표와 네이티브가 같은 매처를 사용하도록 강조 구간을 전달한다.
export const buildTableHighlightCommand = (
  nodes: readonly TableTextNode[],
  keywords: readonly string[],
  documentId: string,
  searchVersion: number,
): string => {
  const groups: TableTextMatches[] = nodes.map((node) => ({
    index: node.index,
    matches: findKeywordMatches(node.text, keywords),
  }));

  return (
    'window.applyKeywordMatches && window.applyKeywordMatches(' +
    serializeForInlineScript(documentId) +
    ', ' +
    String(searchVersion) +
    ', ' +
    serializeForInlineScript(groups) +
    '); true;'
  );
};

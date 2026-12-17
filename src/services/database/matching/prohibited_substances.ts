import {
  chemicalNameKey,
  expandIngredientNames,
  normalizeChemicalText,
  splitChemicalList,
} from './substance_names';
import type {
  IngredientAliasIndex,
  PreparedProhibitedDocument,
  ProhibitedDocument,
  ProhibitedReference,
} from '../types/classification';
// 문구·분류·언어를 가정하지 않고 전체 원문을 검색한다.
export const prepareProhibitedDocument = <T extends ProhibitedDocument>(
  source: T,
): PreparedProhibitedDocument<T> | null => {
  const searchable = normalizeChemicalText(source.contents || '');

  return searchable ? { source, searchable } : null;
};

const MAX_PATTERN_CACHE_SIZE = 2000;
const documentNamePatternCache = new Map<string, RegExp | null>();

// 부분 문자열로 다른 성분을 찾지 않도록 화학명 경계 정규식을 캐싱해 컴파일한다.
const getDocumentNamePattern = (name: string): RegExp | null => {
  const candidate = normalizeChemicalText(name);

  if (chemicalNameKey(candidate).length < 2) {
    return null;
  }

  const cached = documentNamePatternCache.get(candidate);

  if (cached !== undefined) {
    return cached;
  }

  const escaped = candidate
    .replace(/[.*+?^$()|[\]\\{}]/g, '\\$&')
    .replace(/[ -]+/g, '[ -]*');

  const pattern = new RegExp(
    '(^|[^\\p{L}\\p{N}-])' + escaped + '(?=$|[^\\p{L}\\p{N}-])',
    'iu',
  );

  // 세션 장기 사용 시 메모리 무한 증가 방지
  if (documentNamePatternCache.size >= MAX_PATTERN_CACHE_SIZE) {
    documentNamePatternCache.clear();
  }

  documentNamePatternCache.set(candidate, pattern);

  return pattern;
};

// 예외·모니터링을 포함한 전체 DB 원문에서 이름이 일치하는 문서를 반환한다.
export const findProhibitedReferences = <T extends ProhibitedDocument>(
  documents: PreparedProhibitedDocument<T>[],
  ingredients: string,
  aliases?: IngredientAliasIndex,
): ProhibitedReference<T>[] => {
  const references: ProhibitedReference<T>[] = [];
  const names = new Map(
    splitChemicalList(ingredients).map((name) => [chemicalNameKey(name), name]),
  );

  for (const ingredient of names.values()) {
    const patterns = expandIngredientNames(ingredient, aliases)
      .map(getDocumentNamePattern)
      .filter((pattern): pattern is RegExp => pattern !== null);

    if (patterns.length === 0) {
      continue;
    }

    for (const document of documents) {
      const hasReference = patterns.some((pattern) =>
        pattern.test(document.searchable),
      );

      if (hasReference) {
        references.push({ ingredient, source: document.source });
      }
    }
  }

  return references;
};

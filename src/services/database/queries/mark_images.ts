import { binaryToBase64 } from '@utils/index';
import { getDatabase } from '../sqlite';
import {
  IMarkImages,
  TMarkImagesSearchParam,
  TQuerySearchParamResult,
  TWhereQueryClauseFunc,
} from '../types';
import { buildWhereClause } from '../util';

const MAX_CACHE_SIZE = 300;
const base64Cache = new Map<string, string>();

/**
 * mark_images 테이블 조회를 위한 WHERE param 생성
 * @param params 조회할 데이터
 * @returns
 */
const getMarkImagesWhereQuery: TWhereQueryClauseFunc = (
  _params: Partial<TMarkImagesSearchParam>,
): TQuerySearchParamResult<TMarkImagesSearchParam> => {
  return {
    code: {
      query: `code = ?`,
      values: (code: string) => [code],
    },
    title: {
      query: `title LIKE ?`,
      values: (title: string) => [`%${title}%`],
    },
  };
};

// base64 변환 캐싱 처리
export const invalidateMarkImagesCache = (table?: string) => {
  if (!table || table === 'mark_images') {
    base64Cache.clear();
  }
};

const getCachedBase64 = (code: string, raw: unknown): string => {
  const cached = base64Cache.get(code);
  if (cached !== undefined) return cached;

  const converted = binaryToBase64(raw);
  if (base64Cache.size >= MAX_CACHE_SIZE) {
    const oldestKey = base64Cache.keys().next().value;
    if (oldestKey !== undefined) base64Cache.delete(oldestKey);
  }
  base64Cache.set(code, converted);
  return converted;
};

/**
 * 마크 이미지 목록 조회
 * @param params 검색 조건
 * @param queryOption 쿼리 옵션
 * @returns
 */
export const getMarkImages = async (
  params: Partial<TMarkImagesSearchParam> = {},
  queryOption: { page: number; limit: number },
) => {
  const { whereClause, whereValues } = buildWhereClause(
    getMarkImagesWhereQuery,
    params,
  );

  const db = await getDatabase();

  const sql = `SELECT * FROM mark_images ${whereClause || 'WHERE code != "" AND title != "" AND base64 != ""'}
               LIMIT ?, ?`;

  const { page = 1, limit = 30 } = queryOption;
  const offset = (page - 1) * limit;

  const result = await db.getAllAsync<IMarkImages>(sql, [
    ...whereValues,
    offset,
    limit,
  ]);

  // BLOB으로 저장된 base64 컬럼의 값을 이미지로 표시할 수 있도록 base64로 변환한다
  return result.map((v) => ({
    ...v,
    base64: getCachedBase64(v.code, v.base64),
  }));
};

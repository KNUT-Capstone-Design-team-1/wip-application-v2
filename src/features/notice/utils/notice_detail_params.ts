import { INoticeData } from '@features/notice/types/notice_type';
import logger from '@utils/logger';

// URL 파라미터의 id 값을 정수 공지사항 ID로 안전하게 파싱한다.
export const parseNoticeIdParam = (
  rawParam: string | string[] | undefined,
): number | null => {
  const rawId = Array.isArray(rawParam) ? rawParam[0] : rawParam;
  if (typeof rawId !== 'string' || rawId.trim() === '') {
    return null;
  }

  const parsed = Number(rawId);
  return Number.isInteger(parsed) ? parsed : null;
};

// 기존 ?notice=JSON 형태 링크 호환을 위해 예외 안전 파싱을 제공한다.
export const parseLegacyNoticeParam = (
  rawParam: string | string[] | undefined,
): INoticeData | null => {
  const rawNotice = Array.isArray(rawParam) ? rawParam[0] : rawParam;
  if (typeof rawNotice !== 'string' || rawNotice.trim() === '') {
    return null;
  }

  try {
    const parsed = JSON.parse(rawNotice) as Partial<INoticeData> | null;
    if (
      parsed &&
      typeof parsed === 'object' &&
      typeof parsed.idx === 'number' &&
      typeof parsed.title === 'string'
    ) {
      return parsed as INoticeData;
    }
    return null;
  } catch (error) {
    logger.error(
      `[NOTICE-DETAIL] Failed to parse legacy notice param: ${error}`,
    );
    return null;
  }
};

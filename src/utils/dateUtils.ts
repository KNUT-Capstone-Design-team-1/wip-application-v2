import dayjs from 'dayjs';

/**
 * 날짜를 'YYYY-MM-DD HH:mm' 형식으로 포맷팅
 * @param dateString - 포맷팅할 날짜 문자열
 * @returns 포맷팅된 날짜 문자열 (유효하지 않거나 비어 있으면 빈 문자열)
 */
export const formatDate = (dateString: string | null | undefined): string => {
  if (!dateString || dateString.trim() === '') {
    return '';
  }

  const parsed = dayjs(dateString);
  return parsed.isValid() ? parsed.format('YYYY-MM-DD HH:mm') : '';
};

/**
 * 두 날짜가 다른지 확인
 * @param date1 - 첫 번째 날짜 문자열
 * @param date2 - 두 번째 날짜 문자열
 * @returns 두 날짜가 다르면 true, 같으면 false
 */
export const isDifferentDate = (date1: string, date2: string): boolean => {
  return date1 !== date2;
};

/**
 * 등록일과 수정일이 다른지 확인
 * @param createDate - 등록일
 * @param updateDate - 수정일 (미수정 공지의 경우 null 가능)
 * @returns 수정되었으면 true, 아니면 false
 */
export const isModified = (
  createDate: string,
  updateDate: string | null | undefined,
): boolean => {
  // 수정일이 없거나 유효하지 않은 날짜 문자열이면 미수정으로 간주한다.
  if (!updateDate || updateDate.trim() === '' || !dayjs(updateDate).isValid()) {
    return false;
  }

  return isDifferentDate(createDate, updateDate);
};

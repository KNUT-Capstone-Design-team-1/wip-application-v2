import { useEffect, useCallback } from 'react';
import { useSearchResultListStore } from '@features/pill_search_result_list/store/search_result_list_store';
import logger from '@utils/logger';
import { pillSearchResultListService } from '../services/pill_search_result_list_service';

export const useFetchMarkImages = () => {
  const markFront = useSearchResultListStore(
    (s) => s.searchParam?.MARK_CODE_FRONT,
  );
  const markBack = useSearchResultListStore(
    (s) => s.searchParam?.MARK_CODE_BACK,
  );

  // 마크 코드 배열을 받아 이미지 정보를 가져오고 스토어에 업데이트
  const updateMarkImages = useCallback(async (marks: string[]) => {
    const { setMarkImages } = useSearchResultListStore.getState();
    if (marks.length === 0) {
      setMarkImages([]);
      return;
    }

    try {
      const results = await Promise.all(
        marks.map((code) =>
          pillSearchResultListService.getMarkImages(
            { code },
            { page: 1, limit: 1 },
          ),
        ),
      );

      const images = results
        .flat()
        .map((r) => ({ code: r.code, base64: r.base64 }));

      setMarkImages(images);
    } catch (e) {
      logger.error(`Failed to fetch mark images: ${e.stack || e}`);
    }
  }, []);

  useEffect(() => {
    const marks = [markFront, markBack].filter(Boolean) as string[];

    updateMarkImages(marks);
  }, [markFront, markBack, updateMarkImages]);
};

import { noticeRepository } from '../data/repositories/notice_repository';
import { INoticeData } from '@features/notice/types/notice_type';
import logger from '@utils/logger';

export const noticeService = {
  // 공지사항 데이터 정렬 (필독 우선 -> 최신순)
  sortNotices(notices: INoticeData[]): INoticeData[] {
    return notices
      .map((notice) => ({
        ...notice,
        mustRead: Number(notice.mustRead) === 1 ? 1 : 0,
      }))
      .sort((a, b) => {
        if (a.mustRead !== b.mustRead) {
          return b.mustRead - a.mustRead;
        }
        return b.idx - a.idx;
      });
  },

  // 전체 공지사항 목록을 API로부터 가져와 정렬
  async getNoticeList(): Promise<INoticeData[]> {
    try {
      const notices = await noticeRepository.fetchRemoteNotices();
      return this.sortNotices(notices);
    } catch (e) {
      logger.error(`[NOTICE-SERVICE] Failed to get notice list: ${e}`);
      throw e;
    }
  },

  // 캐시된 공지사항 로드
  async getCachedNotices(): Promise<INoticeData[] | null> {
    const notices = await noticeRepository.getCachedNotices();
    return notices ? this.sortNotices(notices) : null;
  },

  // 공지사항 캐싱
  async cacheNotices(notices: INoticeData[]): Promise<void> {
    await noticeRepository.saveCachedNotices(notices);
  },

  // ID 기반 단일 공지 조회 (딥링크·스토어 유실 시 캐시 -> 원격 순으로 복구)
  async findNoticeById(noticeId: number): Promise<INoticeData | null> {
    try {
      const cachedNotices = await this.getCachedNotices();
      if (cachedNotices) {
        const matched = cachedNotices.find((item) => item.idx === noticeId);
        if (matched) {
          return matched;
        }
      }
    } catch (e) {
      logger.error(
        `[NOTICE-SERVICE] Failed to read cached notices for id=${noticeId}: ${e}`,
      );
    }

    try {
      const remoteNotices = await this.getNoticeList();
      try {
        await this.cacheNotices(remoteNotices);
      } catch (cacheError) {
        logger.error(
          `[NOTICE-SERVICE] Failed to cache notices after remote fallback: ${cacheError}`,
        );
      }
      return remoteNotices.find((item) => item.idx === noticeId) ?? null;
    } catch (e) {
      logger.error(
        `[NOTICE-SERVICE] Failed to fetch notice id=${noticeId}: ${e}`,
      );
      return null;
    }
  },

  // 필독 공지사항 필터링
  filterMustReadNotices(notices: INoticeData[]): INoticeData[] {
    return notices.filter((n) => Number(n.mustRead) === 1);
  },
};

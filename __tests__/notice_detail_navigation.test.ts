import { router } from 'expo-router';
import { noticeRepository } from '../src/features/notice/data/repositories/notice_repository';
import { noticeService } from '../src/features/notice/services/notice_service';
import { useNoticeStore } from '../src/features/notice/store/notice_store';
import { useBottomSheet } from '../src/features/notice/hooks/use_bottom_sheet';
import {
  parseLegacyNoticeParam,
  parseNoticeIdParam,
} from '../src/features/notice/utils/notice_detail_params';
import type { INoticeData } from '../src/features/notice/types/notice_type';

jest.mock('react', () => ({
  ...jest.requireActual('react'),
  useCallback: (callback: unknown) => callback,
  useMemo: (factory: () => unknown) => factory(),
}));
jest.mock('zustand/react/shallow', () => ({
  useShallow: (selector: unknown) => selector,
}));
jest.mock('../src/features/notice/store/notice_store', () => {
  const actual = jest.requireActual(
    '../src/features/notice/store/notice_store',
  );
  return {
    useNoticeStore: Object.assign(
      (selector: (state: unknown) => unknown) =>
        selector(actual.useNoticeStore.getState()),
      actual.useNoticeStore,
    ),
  };
});
jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual(
    '@react-native-async-storage/async-storage/jest/async-storage-mock',
  ),
);
jest.mock('expo-router', () => ({ router: { push: jest.fn() } }));
jest.mock('@utils/logger', () => ({
  __esModule: true,
  default: { error: jest.fn() },
}));
jest.mock('../src/features/notice/data/repositories/notice_repository', () => ({
  noticeRepository: {
    fetchRemoteNotices: jest.fn(),
    getCachedNotices: jest.fn(),
    saveCachedNotices: jest.fn(),
  },
}));

const sampleNotice = (idx: number): INoticeData => ({
  idx,
  title: `공지 ${idx}`,
  contents: 'data:image/png;base64,AAAA\n본문 텍스트',
  createDate: '2026-12-11',
  updateDate: '2026-12-11',
  mustRead: 1,
});

beforeEach(() => {
  jest.clearAllMocks();
  useNoticeStore.setState({
    noticeData: [],
    mainBottomSheetData: [],
    noticeDetail: null,
    isVisibleBottomSheet: false,
    isNeverShowAgain: false,
    hasDismissedBottomSheet: false,
  });
  jest.mocked(noticeRepository.getCachedNotices).mockResolvedValue(null);
  jest.mocked(noticeRepository.fetchRemoteNotices).mockResolvedValue([]);
  jest.mocked(noticeRepository.saveCachedNotices).mockResolvedValue(undefined);
});

describe('notice detail navigation & fallback (T-05)', () => {
  it('stores detail in zustand and pushes only id param from bottom sheet', () => {
    const item = sampleNotice(42);
    useBottomSheet().moveToDetailContent(item);

    expect(useNoticeStore.getState().noticeDetail).toEqual(item);
    expect(router.push).toHaveBeenCalledWith({
      pathname: '/notice-detail',
      params: { id: '42' },
    });
  });

  it('parses notice id params safely', () => {
    expect(parseNoticeIdParam('42')).toBe(42);
    expect(parseNoticeIdParam(['7', '8'])).toBe(7);
    expect(parseNoticeIdParam('')).toBeNull();
    expect(parseNoticeIdParam('   ')).toBeNull();
    expect(parseNoticeIdParam('abc')).toBeNull();
    expect(parseNoticeIdParam('1.5')).toBeNull();
    expect(parseNoticeIdParam(undefined)).toBeNull();
  });

  it('parses legacy notice JSON safely without throwing on malformed input', () => {
    const item = sampleNotice(10);
    expect(parseLegacyNoticeParam(JSON.stringify(item))).toEqual(item);
    expect(parseLegacyNoticeParam('{invalid-json')).toBeNull();
    expect(parseLegacyNoticeParam(JSON.stringify({ idx: 1 }))).toBeNull();
    expect(parseLegacyNoticeParam(undefined)).toBeNull();
  });

  it('returns cached notice on store miss without hitting remote API', async () => {
    const cached = sampleNotice(15);
    jest.mocked(noticeRepository.getCachedNotices).mockResolvedValue([cached]);

    const found = await noticeService.findNoticeById(15);

    expect(found).toEqual(cached);
    expect(noticeRepository.fetchRemoteNotices).not.toHaveBeenCalled();
  });

  it('falls back to remote fetch and updates cache when cache misses', async () => {
    const remote = sampleNotice(99);
    jest
      .mocked(noticeRepository.getCachedNotices)
      .mockResolvedValue([sampleNotice(1)]);
    jest
      .mocked(noticeRepository.fetchRemoteNotices)
      .mockResolvedValue([remote]);

    const found = await noticeService.findNoticeById(99);

    expect(found).toEqual(remote);
    expect(noticeRepository.saveCachedNotices).toHaveBeenCalledWith([remote]);
  });

  it('falls back to remote fetch if cache read fails and returns null if remote also fails', async () => {
    jest
      .mocked(noticeRepository.getCachedNotices)
      .mockRejectedValueOnce(new Error('storage error'));
    jest
      .mocked(noticeRepository.fetchRemoteNotices)
      .mockRejectedValueOnce(new Error('offline'));

    const found = await noticeService.findNoticeById(77);

    expect(found).toBeNull();
  });
});

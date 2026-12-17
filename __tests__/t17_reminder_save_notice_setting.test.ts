import AsyncStorage from '@react-native-async-storage/async-storage';
import { pillReminderNotificationScheduleDataSource } from '../src/features/pill_reminder/data/datasources/pill_reminder_notification_schedule_datasource';
import { pillReminderNotificationChannelDataSource } from '../src/features/pill_reminder/data/datasources/pill_reminder_notification_channel_datasource';
import { pillReminderRepository } from '../src/features/pill_reminder/data/repositories/pill_reminder_repository';
import { pillReminderNotificationService } from '../src/features/pill_reminder/services/pill_reminder_notification_service';
import { pillReminderDeleteService } from '../src/features/pill_reminder/services/pill_reminder_delete_service';
import { pillReminderService } from '../src/features/pill_reminder/services/pill_reminder_service';
import { usePillReminderStore } from '../src/features/pill_reminder/store/pill_reminder_store';
import { pillSaveRepository } from '../src/features/pill_save/data/repositories/pill_save_repository';
import { pillSaveService } from '../src/features/pill_save/services/pill_save_service';
import {
  BOTTOM_SHEET_HIDDEN_KEY,
  isBottomSheetDismissalExpired,
} from '../src/features/notice/hooks/use_bottom_sheet';

jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual(
    '@react-native-async-storage/async-storage/jest/async-storage-mock',
  ),
);

jest.mock('@utils/logger', () => ({
  __esModule: true,
  default: {
    info: jest.fn(),
    warn: jest.fn(),
    error: jest.fn(),
  },
}));

const mockScheduleNotificationAsync = jest.fn();
const mockGetNextTriggerDateAsync = jest.fn();
const mockSetNotificationCategoryAsync = jest.fn();
const mockSetNotificationChannelAsync = jest.fn();

jest.mock('expo-notifications', () => ({
  SchedulableTriggerInputTypes: {
    WEEKLY: 'weekly',
    TIME_INTERVAL: 'timeInterval',
  },
  AndroidImportance: { MAX: 5 },
  AndroidNotificationVisibility: { PUBLIC: 1 },
  setNotificationHandler: jest.fn(),
  scheduleNotificationAsync: (...args: unknown[]) =>
    mockScheduleNotificationAsync(...args),
  getNextTriggerDateAsync: (...args: unknown[]) =>
    mockGetNextTriggerDateAsync(...args),
  setNotificationCategoryAsync: (...args: unknown[]) =>
    mockSetNotificationCategoryAsync(...args),
  setNotificationChannelAsync: (...args: unknown[]) =>
    mockSetNotificationChannelAsync(...args),
  getAllScheduledNotificationsAsync: jest.fn().mockResolvedValue([]),
  cancelAllScheduledNotificationsAsync: jest.fn().mockResolvedValue(undefined),
  getPermissionsAsync: jest.fn().mockResolvedValue({ status: 'granted' }),
  requestPermissionsAsync: jest.fn().mockResolvedValue({ status: 'granted' }),
  getLastNotificationResponseAsync: jest.fn().mockResolvedValue(null),
  addNotificationResponseReceivedListener: jest.fn(() => ({
    remove: jest.fn(),
  })),
}));

jest.mock('expo-sqlite', () => ({
  openDatabaseAsync: jest.fn(),
}));

jest.mock('expo-application', () => ({
  applicationId: 'com.whatispill.test',
}));

jest.mock('expo-intent-launcher', () => ({
  startActivityAsync: jest.fn(),
}));

jest.mock('react-native-toast-message', () => ({
  __esModule: true,
  default: { show: jest.fn() },
}));

jest.mock('expo-router', () => ({
  router: { push: jest.fn() },
}));

describe('T-17 F-17: 알림 스케줄 IPC 절감 및 다중 삭제 배치 처리', () => {
  const originalDev = (global as { __DEV__?: boolean }).__DEV__;

  afterEach(() => {
    (global as { __DEV__?: boolean }).__DEV__ = originalDev;
    jest.clearAllMocks();
  });

  it('프로덕션(__DEV__=false)에서는 getNextTriggerDateAsync IPC를 호출하지 않는다', async () => {
    (global as { __DEV__?: boolean }).__DEV__ = false;
    mockScheduleNotificationAsync.mockResolvedValueOnce('notif-1');

    const id =
      await pillReminderNotificationScheduleDataSource.scheduleWeeklyNotification(
        {
          title: '복용 알림',
          body: '타이레놀 1정',
          weekday: 2,
          hour: 9,
          minute: 0,
          data: { reminderId: 1 },
        },
      );

    expect(id).toBe('notif-1');
    expect(mockScheduleNotificationAsync).toHaveBeenCalledTimes(1);
    expect(mockGetNextTriggerDateAsync).not.toHaveBeenCalled();
  });

  it('개발 환경(__DEV__=true)에서는 디버그 확인용 getNextTriggerDateAsync를 호출한다', async () => {
    (global as { __DEV__?: boolean }).__DEV__ = true;
    mockScheduleNotificationAsync.mockResolvedValueOnce('notif-2');
    mockGetNextTriggerDateAsync.mockResolvedValueOnce(1700000000000);

    await pillReminderNotificationScheduleDataSource.scheduleWeeklyNotification(
      {
        title: '복용 알림',
        body: '타이레놀 1정',
        weekday: 2,
        hour: 9,
        minute: 0,
        data: { reminderId: 2 },
      },
    );

    expect(mockScheduleNotificationAsync).toHaveBeenCalledTimes(1);
    expect(mockGetNextTriggerDateAsync).toHaveBeenCalledTimes(1);
  });

  it('복용 알림 다중 삭제 시 DB 일괄 삭제 후 재스케줄링은 1회만 호출한다', async () => {
    const deleteSpy = jest
      .spyOn(pillReminderRepository, 'deleteReminders')
      .mockResolvedValueOnce(true);
    const rescheduleSpy = jest
      .spyOn(pillReminderNotificationService, 'rescheduleAllNotifications')
      .mockResolvedValueOnce({
        total: 0,
        success: 0,
        failed: 0,
        failures: [],
      });

    const result = await pillReminderDeleteService.deleteReminders([1, 2, 3]);

    expect(result).toBe(true);
    expect(deleteSpy).toHaveBeenCalledTimes(1);
    expect(deleteSpy).toHaveBeenCalledWith([1, 2, 3]);
    expect(rescheduleSpy).toHaveBeenCalledTimes(1);

    deleteSpy.mockRestore();
    rescheduleSpy.mockRestore();
  });

  it('보관함 폴더 다중 삭제 시 DB 일괄 삭제 후 알림 재스케줄링은 1회만 호출한다', async () => {
    const deleteFoldersSpy = jest
      .spyOn(pillSaveRepository, 'deleteFolders')
      .mockResolvedValueOnce(true);
    const permSpy = jest
      .spyOn(pillReminderNotificationService, 'getNotificationPermissionState')
      .mockResolvedValueOnce({ notificationGranted: true });
    const rescheduleSpy = jest
      .spyOn(pillReminderNotificationService, 'rescheduleAllNotifications')
      .mockResolvedValueOnce({
        total: 0,
        success: 0,
        failed: 0,
        failures: [],
      });

    const deleted = await pillSaveService.deleteFolders([10, 20, 30]);

    expect(deleted).toBe(true);
    expect(deleteFoldersSpy).toHaveBeenCalledTimes(1);
    expect(deleteFoldersSpy).toHaveBeenCalledWith([10, 20, 30]);
    expect(rescheduleSpy).toHaveBeenCalledTimes(1);

    deleteFoldersSpy.mockRestore();
    permSpy.mockRestore();
    rescheduleSpy.mockRestore();
  });
});

describe('T-17 F-19: 보관함 폴더 프리뷰 선택적 조회', () => {
  it('includePreviews: false 옵션 시 프리뷰 이미지 JOIN 쿼리를 생략한다', async () => {
    const getFoldersSpy = jest
      .spyOn(pillSaveRepository, 'getFolders')
      .mockResolvedValueOnce([
        {
          id: 1,
          name: '기본 폴더',
          is_default: 1,
          created_at: '2026-01-01',
          pill_count: 5,
        },
      ]);
    const previewSpy = jest
      .spyOn(pillSaveRepository, 'getFolderPreviewImagesByIds')
      .mockResolvedValueOnce({ 1: ['https://example.com/a.png'] });

    const folders = await pillSaveService.getFolders('name_asc', {
      includePreviews: false,
    });

    expect(folders).toHaveLength(1);
    expect(folders[0].preview_images).toEqual([]);
    expect(previewSpy).not.toHaveBeenCalled();

    getFoldersSpy.mockRestore();
    previewSpy.mockRestore();
  });
});

describe('T-17 F-20: 공지 만료 선확인 · 채널 1회 초기화 · 설정 COUNT 경량 조회', () => {
  beforeEach(async () => {
    await AsyncStorage.clear();
  });

  it('하루 보지 않기 만료 전에는 false, 만료 후에는 true를 반환한다', async () => {
    await AsyncStorage.setItem(
      BOTTOM_SHEET_HIDDEN_KEY,
      String(Date.now() + 60_000),
    );
    expect(await isBottomSheetDismissalExpired()).toBe(false);

    await AsyncStorage.setItem(
      BOTTOM_SHEET_HIDDEN_KEY,
      String(Date.now() - 1_000),
    );
    expect(await isBottomSheetDismissalExpired()).toBe(true);
  });

  it('알림 채널·카테고리 설정은 반복 호출되어도 프로세스당 1회만 IPC를 실행한다', async () => {
    mockSetNotificationCategoryAsync.mockResolvedValue(undefined);
    mockSetNotificationChannelAsync.mockResolvedValue(undefined);

    await pillReminderNotificationChannelDataSource.setNotificationChannel();
    await pillReminderNotificationChannelDataSource.setNotificationChannel();

    expect(mockSetNotificationCategoryAsync).toHaveBeenCalledTimes(1);
  });

  it('fetchReminderCount는 전체 목록 조회 없이 COUNT(*) 결과만 동기화하고, 전체 삭제 시 0으로 초기화한다', async () => {
    usePillReminderStore.setState({
      reminders: [],
      reminderCount: 0,
      remindedItemSeqs: [],
      isLoading: false,
    });

    const getCountSpy = jest
      .spyOn(pillReminderService, 'getReminderCount')
      .mockResolvedValueOnce(4);
    const getRemindersSpy = jest.spyOn(pillReminderService, 'getReminders');
    const deleteAllSpy = jest
      .spyOn(pillReminderService, 'deleteAllReminders')
      .mockResolvedValueOnce(true);

    await usePillReminderStore.getState().fetchReminderCount();
    expect(usePillReminderStore.getState().reminderCount).toBe(4);
    expect(getCountSpy).toHaveBeenCalledTimes(1);
    expect(getRemindersSpy).not.toHaveBeenCalled();

    const deleted = await usePillReminderStore.getState().deleteAllReminders();
    expect(deleted).toBe(true);
    expect(usePillReminderStore.getState().reminderCount).toBe(0);
    expect(getRemindersSpy).not.toHaveBeenCalled();

    getCountSpy.mockRestore();
    getRemindersSpy.mockRestore();
    deleteAllSpy.mockRestore();
  });
});

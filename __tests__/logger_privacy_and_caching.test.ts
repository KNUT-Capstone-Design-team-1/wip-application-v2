import forge from 'node-forge';
import * as Notifications from 'expo-notifications';
import logger from '../src/utils/logger';
import { requestWriteLog } from '../src/services/apis/google_cloud/wip_log';
import { getToken } from '../src/services/apis/google_cloud/google_cloud_token';
import { pillReminderNotificationScheduleDataSource } from '../src/features/pill_reminder/data/datasources/pill_reminder_notification_schedule_datasource';

jest.mock('../src/services/apis/google_cloud/wip_log', () => ({
  requestWriteLog: jest.fn(),
}));

jest.mock('expo-notifications', () => ({
  SchedulableTriggerInputTypes: {
    WEEKLY: 'weekly',
    TIME_INTERVAL: 'timeInterval',
  },
  scheduleNotificationAsync: jest.fn(),
  getNextTriggerDateAsync: jest.fn(),
  getAllScheduledNotificationsAsync: jest.fn(),
  cancelAllScheduledNotificationsAsync: jest.fn(),
}));

const flushMicrotasks = async () => {
  await Promise.resolve();
  await Promise.resolve();
};

describe('logger remote policy', () => {
  const originalDev = (globalThis as { __DEV__: boolean }).__DEV__;
  let consoleLogSpy: jest.SpyInstance;

  beforeEach(() => {
    jest.clearAllMocks();
    consoleLogSpy = jest.spyOn(console, 'log').mockImplementation(() => {});
    jest.mocked(requestWriteLog).mockResolvedValue(undefined);
  });

  afterEach(() => {
    (globalThis as { __DEV__: boolean }).__DEV__ = originalDev;
    consoleLogSpy.mockRestore();
  });

  it('logs locally only and never sends remotely in __DEV__', async () => {
    (globalThis as { __DEV__: boolean }).__DEV__ = true;

    logger.info('dev info');
    logger.warn('dev warn');
    logger.error('dev error');
    await flushMicrotasks();

    expect(consoleLogSpy).toHaveBeenCalledTimes(3);
    expect(requestWriteLog).not.toHaveBeenCalled();
  });

  it('sends only logger.error asynchronously via microtask in production', async () => {
    (globalThis as { __DEV__: boolean }).__DEV__ = false;

    logger.info('user activity');
    logger.warn('ad warning');
    logger.error('fatal error');

    // 호출 직후 동기 구간에서는 아직 원격 전송이 실행되지 않아야 함
    expect(requestWriteLog).not.toHaveBeenCalled();

    await flushMicrotasks();

    expect(consoleLogSpy).not.toHaveBeenCalled();
    expect(requestWriteLog).toHaveBeenCalledTimes(1);
    expect(requestWriteLog).toHaveBeenCalledWith('error', 'fatal error');
  });

  it('swallows remote log failures in production without throwing', async () => {
    (globalThis as { __DEV__: boolean }).__DEV__ = false;
    jest
      .mocked(requestWriteLog)
      .mockRejectedValueOnce(new Error('network down'));

    logger.error('crash context');
    await flushMicrotasks();

    expect(requestWriteLog).toHaveBeenCalledTimes(1);
  });
});

describe('pill reminder notification log privacy', () => {
  const originalDev = (globalThis as { __DEV__: boolean }).__DEV__;
  let consoleLogSpy: jest.SpyInstance;

  beforeEach(() => {
    jest.clearAllMocks();
    consoleLogSpy = jest.spyOn(console, 'log').mockImplementation(() => {});
    jest.mocked(requestWriteLog).mockResolvedValue(undefined);
  });

  afterEach(() => {
    (globalThis as { __DEV__: boolean }).__DEV__ = originalDev;
    consoleLogSpy.mockRestore();
  });

  it('omits medication title and body from scheduled notifications log in __DEV__', async () => {
    (globalThis as { __DEV__: boolean }).__DEV__ = true;
    jest
      .mocked(Notifications.getAllScheduledNotificationsAsync)
      .mockResolvedValueOnce([
        {
          identifier: 'notif-1',
          content: {
            title: '아침 약 복용 알림',
            body: '혈압약 1정, 타이레놀 2정\n[식후 30분 개인메모]',
          },
          trigger: {
            type: 'weekly',
            weekday: 2,
            hour: 8,
            minute: 30,
          },
        } as unknown as Notifications.NotificationRequest,
      ]);

    await pillReminderNotificationScheduleDataSource.logScheduledNotifications();

    expect(consoleLogSpy).toHaveBeenCalledTimes(1);
    const loggedMessage = String(consoleLogSpy.mock.calls[0][0]);
    expect(loggedMessage).not.toContain('혈압약');
    expect(loggedMessage).not.toContain('타이레놀');
    expect(loggedMessage).not.toContain('개인메모');
    expect(loggedMessage).not.toContain('아침 약 복용 알림');
  });

  it('skips querying scheduled notifications in production', async () => {
    (globalThis as { __DEV__: boolean }).__DEV__ = false;

    await pillReminderNotificationScheduleDataSource.logScheduledNotifications();

    expect(
      Notifications.getAllScheduledNotificationsAsync,
    ).not.toHaveBeenCalled();
    expect(requestWriteLog).not.toHaveBeenCalled();
  });

  it('omits medication title and body when scheduling fails', async () => {
    (globalThis as { __DEV__: boolean }).__DEV__ = false;
    jest
      .mocked(Notifications.scheduleNotificationAsync)
      .mockRejectedValueOnce(new Error('OS alarm limit'));

    await expect(
      pillReminderNotificationScheduleDataSource.scheduleWeeklyNotification({
        title: '저녁 복약',
        body: '당뇨약 1정\n[비밀 메모]',
        weekday: 3,
        hour: 19,
        minute: 0,
        data: { reminderId: 7 },
      }),
    ).rejects.toThrow('OS alarm limit');

    await flushMicrotasks();

    expect(requestWriteLog).toHaveBeenCalledTimes(1);
    const [, sentMessage] = jest.mocked(requestWriteLog).mock.calls[0];
    expect(sentMessage).not.toContain('당뇨약');
    expect(sentMessage).not.toContain('비밀 메모');
    expect(sentMessage).not.toContain('저녁 복약');
    expect(sentMessage).toContain('reminderId=7');
  });
});

describe('google_cloud_token public key caching', () => {
  const originalPem = process.env.EXPO_PUBLIC_GOOGLE_CLOUD_RSA_PUB_KEY;

  afterEach(() => {
    process.env.EXPO_PUBLIC_GOOGLE_CLOUD_RSA_PUB_KEY = originalPem;
    jest.restoreAllMocks();
  });

  it('parses PEM public key only once for repeated getToken calls', () => {
    const keypair = forge.pki.rsa.generateKeyPair({ bits: 512 });
    const pem = forge.pki.publicKeyToPem(keypair.publicKey);
    process.env.EXPO_PUBLIC_GOOGLE_CLOUD_RSA_PUB_KEY = pem.replace(
      /\n/g,
      '\\n',
    );

    const parseSpy = jest.spyOn(forge.pki, 'publicKeyFromPem');

    const firstToken = getToken();
    const secondToken = getToken();

    expect(firstToken.length).toBeGreaterThan(0);
    expect(secondToken.length).toBeGreaterThan(0);
    expect(parseSpy).toHaveBeenCalledTimes(1);
  });
});

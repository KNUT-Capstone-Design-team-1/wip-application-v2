import * as Notifications from 'expo-notifications';
import {
  IScheduleSnoozeNotificationParams,
  IScheduleWeeklyNotificationParams,
} from '@features/pill_reminder/types/pill_reminder_data_type';
import {
  ScheduledNotificationSummarySource,
  ScheduleNotificationRequest,
} from '@features/pill_reminder/types/pill_reminder_notification_type';
import {
  describeScheduleError,
  buildWeeklyNotificationRequest,
  buildSnoozeNotificationRequest,
} from '@features/pill_reminder/utils/reminder_notification_trigger_helper';
import logger from '@utils/logger';

// 실제 OS 알림 스케줄러 등록
const scheduleRequest = async (
  request: ScheduleNotificationRequest,
  reminderId: number,
): Promise<string> => {
  const identifier = await Notifications.scheduleNotificationAsync(request);

  // 프로덕션에서는 디버그 로그 전용 getNextTriggerDateAsync IPC를 호출하지 않는다.
  if (__DEV__) {
    let nextTriggerDate: number | null = null;

    try {
      nextTriggerDate = await Notifications.getNextTriggerDateAsync(
        request.trigger,
      );
    } catch (error) {
      logger.warn(
        `[NOTIFICATION] Failed to verify next trigger reminderId=${reminderId} error=${describeScheduleError(error)}`,
      );
    }

    logger.info(
      `[NOTIFICATION] reminderId=${reminderId} notificationId=${identifier} trigger=${JSON.stringify(request.trigger)} nextTriggerDate=${nextTriggerDate ?? 'none'} scheduled=true`,
    );
  }

  return identifier;
};

// OS에 등록된 예약 알림 목록 로깅 (개발 환경 전용, 약물명·메모 등 민감정보 제외)
const logScheduledNotifications = async (): Promise<void> => {
  if (!__DEV__) {
    return;
  }

  const scheduledNotifications =
    await Notifications.getAllScheduledNotificationsAsync();

  const summaries = scheduledNotifications.map(
    (notification: ScheduledNotificationSummarySource) => {
      const trigger = notification.trigger;

      // title/body에는 복용 의약품명과 개인 메모(민감정보)가 포함되므로 로그에서 제외
      return {
        id: notification.identifier,
        triggerType: trigger?.type,
        weekday: trigger?.weekday,
        hour: trigger?.hour,
        minute: trigger?.minute,
        channelId: trigger?.channelId,
      };
    },
  );

  logger.info(
    `[NOTIFICATION] Scheduled notifications: ${JSON.stringify(summaries)}`,
  );
};

export const pillReminderNotificationScheduleDataSource = {
  // 실제 OS에 등록된 예약 알림 목록 로깅
  async logScheduledNotifications() {
    await logScheduledNotifications();
  },

  // 모든 예약 알림 취소
  async cancelAllScheduledNotifications() {
    await Notifications.cancelAllScheduledNotificationsAsync();
  },

  // 주간 반복 알림 예약
  async scheduleWeeklyNotification(
    params: IScheduleWeeklyNotificationParams,
  ): Promise<string> {
    const request = buildWeeklyNotificationRequest(params);

    try {
      return await scheduleRequest(request, params.data.reminderId);
    } catch (e) {
      // request.content(title/body)에는 복용 의약품명과 개인 메모가 포함되므로 trigger만 기록
      logger.error(
        `[NOTIFICATION-DATASOURCE] Failed to schedule reminderId=${params.data?.reminderId ?? 'n/a'} error=${describeScheduleError(e)} trigger=${JSON.stringify(
          request.trigger,
        )}`,
      );
      throw e;
    }
  },

  // 스누즈(다시 알림) 예약
  async scheduleSnoozeNotification(
    params: IScheduleSnoozeNotificationParams,
  ): Promise<string> {
    const request = buildSnoozeNotificationRequest(params);

    try {
      return await scheduleRequest(request, params.data.reminderId);
    } catch (e) {
      // request.content(title/body)에는 복용 의약품명과 개인 메모가 포함되므로 trigger만 기록
      logger.error(
        `[NOTIFICATION-DATASOURCE] Failed to schedule snooze reminderId=${params.data?.reminderId ?? 'n/a'} error=${describeScheduleError(e)} trigger=${JSON.stringify(
          request.trigger,
        )}`,
      );
      throw e;
    }
  },
};

import { pillReminderRepository } from '@features/pill_reminder/data/repositories/pill_reminder_repository';
import { pillReminderNotificationService } from '@features/pill_reminder/services/pill_reminder_notification_service';
import logger from '@utils/logger';

// 복용 알림 삭제 및 활성 토글 비즈니스 서비스
export const pillReminderDeleteService = {
  // 복용 알림 활성/비활성 토글 유스케이스
  async toggleReminder(id: number, isEnabled: boolean): Promise<boolean> {
    try {
      const result = await pillReminderRepository.toggleReminder(id, isEnabled);

      // 시스템 로컬 푸시 알림 스케줄 동기화
      await pillReminderNotificationService.rescheduleAllNotifications();

      return result;
    } catch (e) {
      logger.error(`[PILL-REMINDER-DELETE-SERVICE] Failed to toggle: ${e}`);
      return false;
    }
  },

  // 복용 알림 단일 삭제 유스케이스
  async deleteReminder(id: number): Promise<boolean> {
    try {
      const result = await pillReminderRepository.deleteReminder(id);

      // 시스템 로컬 푸시 알림 스케줄 동기화
      await pillReminderNotificationService.rescheduleAllNotifications();

      return result;
    } catch (e) {
      logger.error(`[PILL-REMINDER-DELETE-SERVICE] Failed to delete: ${e}`);
      return false;
    }
  },

  // 복용 알림 다중 삭제 유스케이스 (DB 일괄 삭제 후 1회만 OS 알림 재스케줄링)
  async deleteReminders(ids: number[]): Promise<boolean> {
    try {
      if (ids.length === 0) {
        return true;
      }

      const result = await pillReminderRepository.deleteReminders(ids);

      // SE-10 대응: 디바운스 지연 없이 일괄 삭제 직후 1회 동기 재스케줄링
      if (result) {
        await pillReminderNotificationService.rescheduleAllNotifications();
      }

      return result;
    } catch (e) {
      logger.error(
        `[PILL-REMINDER-DELETE-SERVICE] Failed to delete multiple: ${e}`,
      );
      return false;
    }
  },

  // 모든 복용 알림 전체 삭제 유스케이스
  async deleteAllReminders(): Promise<boolean> {
    try {
      const result = await pillReminderRepository.deleteAllReminders();

      // 시스템 로컬 푸시 알림 스케줄 동기화 (모두 취소)
      await pillReminderNotificationService.rescheduleAllNotifications();

      return result;
    } catch (e) {
      logger.error(`[PILL-REMINDER-DELETE-SERVICE] Failed to delete all: ${e}`);
      return false;
    }
  },
};

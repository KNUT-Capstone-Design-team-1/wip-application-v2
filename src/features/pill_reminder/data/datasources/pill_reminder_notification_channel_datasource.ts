import { Platform } from 'react-native';
import {
  AndroidImportance,
  AndroidNotificationVisibility,
  setNotificationCategoryAsync,
  setNotificationChannelAsync,
} from 'expo-notifications';
import {
  CHANNEL_VIBRATION_PATTERN,
  NOTIFICATION_ACTION_CONFIRM,
  NOTIFICATION_ACTION_SNOOZE,
  NOTIFICATION_CATEGORY_REMINDER,
  NOTIFICATION_CHANNEL_ID,
  NOTIFICATION_CHANNEL_NAME,
  NOTIFICATION_LIGHT_COLOR,
} from '@features/pill_reminder/constants/reminder_notification_constant';
import logger from '@utils/logger';

let isChannelInitialized = false;
let channelInitPromise: Promise<void> | null = null;

// Android 채널과 알림 액션 카테고리 설정을 담당한다.
export const pillReminderNotificationChannelDataSource = {
  // Android 채널 및 인터랙티브 알림 카테고리를 앱 프로세스당 1회만 설정한다.
  async setNotificationChannel() {
    if (isChannelInitialized) {
      return;
    }

    if (channelInitPromise) {
      await channelInitPromise;
      return;
    }

    channelInitPromise = (async () => {
      try {
        await setNotificationCategoryAsync(NOTIFICATION_CATEGORY_REMINDER, [
          {
            identifier: NOTIFICATION_ACTION_CONFIRM,
            buttonTitle: '복용 완료',
            options: { opensAppToForeground: true },
          },
          {
            identifier: NOTIFICATION_ACTION_SNOOZE,
            buttonTitle: '5분 뒤 다시 알림',
            options: { opensAppToForeground: true },
          },
        ]);

        const isAndroid = Platform.OS === 'android';
        if (isAndroid) {
          await setNotificationChannelAsync(NOTIFICATION_CHANNEL_ID, {
            name: NOTIFICATION_CHANNEL_NAME,
            importance: AndroidImportance.MAX,
            vibrationPattern: CHANNEL_VIBRATION_PATTERN,
            lightColor: NOTIFICATION_LIGHT_COLOR,
            enableVibrate: true,
            showBadge: true,
            lockscreenVisibility: AndroidNotificationVisibility.PUBLIC,
            bypassDnd: false,
          });
        }

        isChannelInitialized = true;
      } catch (e) {
        logger.error(
          `[NOTIFICATION-DATASOURCE] Failed to set channel or categories: ${e}`,
        );
      } finally {
        channelInitPromise = null;
      }
    })();

    await channelInitPromise;
  },
};

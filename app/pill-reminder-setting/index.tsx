import { useCallback } from 'react';
import { useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useHeaderTitleStore } from '@layouts/header/store/header_title_store';
import { PillReminderSettingScreen } from '@features/pill_reminder/screens/PillReminderSettingScreen';

export default function PillReminderSettingRoute() {
  const { reminderId } = useLocalSearchParams<{ reminderId?: string }>();

  useFocusEffect(
    useCallback(() => {
      const { setTitle, resetTitle } = useHeaderTitleStore.getState();
      setTitle(reminderId ? '복용 알림 수정' : '알약 복용 알림 설정');
      return () => resetTitle();
    }, [reminderId]),
  );

  return <PillReminderSettingScreen />;
}

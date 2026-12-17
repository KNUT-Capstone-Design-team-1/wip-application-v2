import { useCallback } from 'react';
import { useFocusEffect } from 'expo-router';
import { useHeaderTitleStore } from '@layouts/header/store/header_title_store';
import { PillReminderListScreen } from '@features/pill_reminder/screens/PillReminderListScreen';

export default function PillReminderRoute() {
  useFocusEffect(
    useCallback(() => {
      const { setTitle, resetTitle } = useHeaderTitleStore.getState();
      setTitle('복용 알림');
      return () => resetTitle();
    }, []),
  );

  return <PillReminderListScreen />;
}

import React, { useEffect } from 'react';
import { View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { styles } from './styles/_layout';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import Layout from '@layouts/Layout';
import {
  useAppInitializer,
  DatabaseUpdateView,
  DatabaseUpdateModal,
} from '@features/database_update';
import MainNoticeBottomSheet from '@features/notice/components/MainNoticeBottomSheet';
import Toast from 'react-native-toast-message';
import toastConfig from '@components/config/toastConfig';
import { px } from '@utils/responsive';
import { initAdMob } from '@features/ads/utils/config';
import FullSizeLoading from '@components/common/FullSizeLoading';
import CommonModal from '@components/common/CommonModal';
import { pillReminderNotificationService } from '@features/pill_reminder/services/pill_reminder_notification_service';
import CameraGuideModal from '@features/pill_image_search/components/organisms/CameraGuideModal';
import ImageSelectBottomSheet from '@features/pill_image_search/components/organisms/ImageSelectBottomSheet';
import { preloadKoreanHolidays } from '@utils/korean_holidays';
import { logger } from '@utils/index';
import { GuideProvider, GuideOverlay } from '@features/guide';
import { guideStorage } from '@utils/guide_storage';

/**
 * 앱의 최상위 레이아웃 컴포넌트
 * 앱 초기화 상태에 따라 데이터베이스 업데이트 화면 또는 메인 앱 화면을 렌더링
 */
const RootLayout = () => {
  const { isInitializing, updateProgress } = useAppInitializer();

  useEffect(() => {
    if (!isInitializing) {
      preloadKoreanHolidays().catch((e) => {
        logger.error(`korean holidays preload fail : ${e?.stack || e}`);
      });

      pillReminderNotificationService.startWatcher();

      // 첫 메인 화면 페인트 이후 AdMob SDK를 지연 초기화해 콜드 스타트 WebView 경합을 방지한다.
      const adMobFrameId = requestAnimationFrame(() => {
        void initAdMob();
      });

      return () => {
        cancelAnimationFrame(adMobFrameId);
        pillReminderNotificationService.stopWatcher();
      };
    }
  }, [isInitializing]);

  // 초기화 중이면 로딩 화면 표시
  if (isInitializing) {
    return (
      <GestureHandlerRootView style={styles.container}>
        <SafeAreaProvider>
          <StatusBar style="dark" />
          <DatabaseUpdateView
            status={updateProgress.status}
            progress={updateProgress.progress}
            isUpdating={updateProgress.isUpdating}
          />
          <DatabaseUpdateModal />
          <Toast
            config={toastConfig}
            position="bottom"
            bottomOffset={px(100)}
          />
        </SafeAreaProvider>
      </GestureHandlerRootView>
    );
  }

  return (
    <GestureHandlerRootView style={styles.container}>
      <SafeAreaProvider>
        <StatusBar style="dark" />
        <GuideProvider storage={guideStorage}>
          <Layout />
          <MainNoticeBottomSheet />
          <FullSizeLoading />
          <CommonModal />
          <CameraGuideModal />
          <ImageSelectBottomSheet />
          <View style={styles.toastContainer}>
            <Toast
              config={toastConfig}
              position="bottom"
              bottomOffset={px(100)}
            />
          </View>
          {/* feature별로 두면 Modal 로 인한 좌표 어긋남이 재발하므로 앱 루트 마지막 1회 고정 */}
          <GuideOverlay />
        </GuideProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
};

export default RootLayout;

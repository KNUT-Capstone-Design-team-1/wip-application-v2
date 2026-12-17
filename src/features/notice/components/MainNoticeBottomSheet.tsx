import React, { useEffect } from 'react';
import BottomSheet from './BottomSheet';
import {
  isBottomSheetDismissalExpired,
  useBottomSheet,
} from '../hooks/use_bottom_sheet';
import { usePathname } from 'expo-router';
import { AppState } from 'react-native';
import { useNotices } from '../hooks/use_notice';
import { useAppStateStore } from '@store/app_state_store';
import { useNoticeStore } from '../store/notice_store';

import { INoticeData } from '../types/notice_type';

interface HomeNoticeBottomSheetViewProps {
  data: INoticeData[];
  onClose: () => void;
  onNeverShowAgain: () => void;
}

// 바텀시트가 실제로 열려야 할 때만 usePathname()을 구독해 평소 화면 이동 시 루트 리렌더를 차단한다.
const HomeNoticeBottomSheetView: React.FC<HomeNoticeBottomSheetViewProps> = ({
  data,
  onClose,
  onNeverShowAgain,
}) => {
  const pathName = usePathname();

  if (pathName !== '/') {
    return null;
  }

  return (
    <BottomSheet
      data={data}
      onClose={onClose}
      onNeverShowAgain={onNeverShowAgain}
    />
  );
};

/**
 * 홈 화면 전용 공지사항 바텀시트 컨트롤러 컴포넌트
 * Layout과의 결합도를 낮추기 위해 데이터 페칭 및 노출 로직을 캡슐화함
 */
const MainNoticeBottomSheet = () => {
  const { getNoticeBottomSheet } = useNotices();
  const {
    isVisibleBottomSheet,
    handleClose,
    handleNeverShowAgain,
    mainBottomSheetData,
    checkShouldShow,
  } = useBottomSheet();

  useEffect(() => {
    getNoticeBottomSheet();
  }, [getNoticeBottomSheet]);

  useEffect(() => {
    checkShouldShow();
  }, [mainBottomSheetData, checkShouldShow]);

  // 뒤로가기 종료 후 재실행 또는 하루 보지 않기 만료 시에만 공지사항 데이터 갱신
  useEffect(() => {
    let isMounted = true;

    const subscription = AppState.addEventListener('change', (nextAppState) => {
      if (nextAppState !== 'active') {
        return;
      }

      const { isExited, setIsExited } = useAppStateStore.getState();
      const { isNeverShowAgain } = useNoticeStore.getState();

      if (isExited) {
        useNoticeStore.setState({ hasDismissedBottomSheet: false });
        void getNoticeBottomSheet();
        setIsExited(false);
        return;
      }

      if (!isNeverShowAgain) {
        return;
      }

      // 숨김 기간이 아직 남아있으면 불필요한 공지 캐시 파싱·원격 API 호출을 건너뛴다.
      void (async () => {
        const isExpired = await isBottomSheetDismissalExpired();
        if (!isMounted || !isExpired) {
          return;
        }
        useNoticeStore.setState({ hasDismissedBottomSheet: false });
        void getNoticeBottomSheet();
      })();
    });
    return () => {
      isMounted = false;
      subscription.remove();
    };
  }, [getNoticeBottomSheet]);

  // 표시할 데이터가 없으면 usePathname()을 구독하는 뷰를 마운트하지 않는다.
  if (!isVisibleBottomSheet || mainBottomSheetData.length === 0) {
    return null;
  }

  return (
    <HomeNoticeBottomSheetView
      data={mainBottomSheetData}
      onClose={handleClose}
      onNeverShowAgain={handleNeverShowAgain}
    />
  );
};

export default MainNoticeBottomSheet;

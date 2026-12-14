import { useCallback, useEffect } from 'react';
import { useFocusEffect } from 'expo-router';
import {
  usePillDetailLoadActions,
  usePillDetailSaveActions,
} from './use_pill_detail_actions';

// 화면 진입 시 조회·저장 상태 초기화와 이탈 정리.
export const usePillDetailInit = () => {
  const { load, cancel } = usePillDetailLoadActions();
  const { refreshSavedFolders } = usePillDetailSaveActions();

  useFocusEffect(
    useCallback(() => {
      // 스켈레톤 첫 프레임 페인트 이후 데이터 로드를 시작해 push 전환 경합 완화
      const frameId = requestAnimationFrame(() => {
        void load();
      });

      return () => {
        cancelAnimationFrame(frameId);
        cancel();
      };
    }, [load, cancel]),
  );

  useEffect(() => {
    void refreshSavedFolders();
  }, [refreshSavedFolders]);
};

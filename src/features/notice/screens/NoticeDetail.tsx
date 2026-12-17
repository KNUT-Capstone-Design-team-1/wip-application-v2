import React, { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, ScrollView, View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { BaseText } from '@components/common/BaseText';
import { COLOR } from '@constants/color';
import NoticeDetailContent from '@features/notice/components/NoticeDetailContent';
import { noticeService } from '@features/notice/services/notice_service';
import { useNoticeStore } from '@features/notice/store/notice_store';
import {
  parseLegacyNoticeParam,
  parseNoticeIdParam,
} from '@features/notice/utils/notice_detail_params';
import { useHeaderTitleStore } from '@layouts/header/store/header_title_store';
import { styles } from '../styles/NoticeDetail';

const NoticeDetail = () => {
  const params = useLocalSearchParams<{
    id?: string | string[];
    notice?: string | string[];
  }>();

  const noticeId = parseNoticeIdParam(params.id);

  // 스토어에 이미 로드된 공지가 있으면 즉시 사용하여 불필요한 직렬화·재요청을 피한다.
  const storeNotice = useNoticeStore((state) => {
    if (noticeId === null) return null;
    if (state.noticeDetail?.idx === noticeId) return state.noticeDetail;
    return (
      state.noticeData.find((item) => item.idx === noticeId) ??
      state.mainBottomSheetData.find((item) => item.idx === noticeId) ??
      null
    );
  });

  // 기존 URL 파라미터(?notice=JSON) 호환을 위해 예외 안전 파싱을 유지한다.
  const legacyNotice = useMemo(
    () => parseLegacyNoticeParam(params.notice),
    [params.notice],
  );

  const notice = storeNotice ?? legacyNotice;

  // 딥링크 진입·프로세스 재시작으로 스토어가 비었을 때 캐시 -> 원격 순으로 복구한다.
  const [settledFallbackId, setSettledFallbackId] = useState<number | null>(
    null,
  );
  const needsFallback = notice === null && noticeId !== null;
  const isLoadingFallback = needsFallback && settledFallbackId !== noticeId;

  useEffect(() => {
    if (!needsFallback || noticeId === null) return;

    let cancelled = false;
    const loadFallbackNotice = async () => {
      try {
        const found = await noticeService.findNoticeById(noticeId);
        if (!cancelled && found) {
          useNoticeStore.getState().setNoticeDetail(found);
        }
      } finally {
        if (!cancelled) {
          setSettledFallbackId(noticeId);
        }
      }
    };

    void loadFallbackNotice();

    return () => {
      cancelled = true;
    };
  }, [needsFallback, noticeId]);

  const noticeTitle = notice?.title;
  useEffect(() => {
    const { setTitle, resetTitle } = useHeaderTitleStore.getState();
    if (noticeTitle) {
      setTitle(noticeTitle);
    }

    return () => resetTitle();
  }, [noticeTitle]);

  useEffect(() => {
    return () => {
      // 상세 화면 이탈 시 대용량 본문 참조를 정리하되, 다른 공지가 열려 있으면 유지한다.
      const { noticeDetail, setNoticeDetail } = useNoticeStore.getState();
      if (noticeId !== null && noticeDetail?.idx === noticeId) {
        setNoticeDetail(null);
      }
    };
  }, [noticeId]);

  if (isLoadingFallback) {
    return (
      <View style={styles.stateContainer}>
        <ActivityIndicator size="large" color={COLOR.primary} />
      </View>
    );
  }

  if (!notice) {
    return (
      <View style={styles.stateContainer}>
        <BaseText size={14} weight="medium" style={styles.emptyText}>
          공지사항을 찾을 수 없습니다.
        </BaseText>
      </View>
    );
  }

  return (
    <ScrollView style={styles.scrollViewWrapper}>
      <NoticeDetailContent noticeDetailContent={notice} />
    </ScrollView>
  );
};

export default NoticeDetail;

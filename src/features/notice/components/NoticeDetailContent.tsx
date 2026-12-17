import React, { memo } from 'react';
import { View } from 'react-native';
import { BaseText } from '@components/common/BaseText';
import { formatDate, isModified } from '@utils/dateUtils';
import { styles } from '../styles/NoticeDetailContent';
import { INoticeData } from '../types/notice_type';
import RenderNoticeContent from './RenderNoticeContent';

const NoticeDetailContent = ({
  noticeDetailContent,
}: {
  noticeDetailContent: INoticeData;
}) => {
  // 생성일, 수정일 다른지 비교 (updateDate가 null인 미수정 공지 대응)
  const isContentModified = isModified(
    noticeDetailContent.createDate,
    noticeDetailContent.updateDate,
  );
  const formattedUpdateDate = isContentModified
    ? formatDate(noticeDetailContent.updateDate)
    : '';

  return (
    <View style={styles.noticeDetailWrapper}>
      <BaseText size={20} weight="bold" style={styles.noticeTitle}>
        {noticeDetailContent.title}
      </BaseText>
      <View style={styles.noticeDateWrapper}>
        <BaseText
          size={12}
          weight="regular"
          style={styles.noticeDate}
        >{`등록일 : ${formatDate(noticeDetailContent.createDate)}`}</BaseText>
        {Boolean(formattedUpdateDate) && (
          <BaseText
            size={12}
            weight="regular"
            style={styles.noticeDate}
          >{`수정일 : ${formattedUpdateDate}`}</BaseText>
        )}
      </View>
      <View style={styles.hr} />
      {/* View/Image를 포함한 본문이 Text 내부에 중첩되지 않도록 View 컨테이너로 분리한다. */}
      <View>
        {noticeDetailContent.contents ? (
          <RenderNoticeContent contents={noticeDetailContent.contents} />
        ) : (
          <BaseText size={14} weight="medium" style={styles.noticeContent}>
            내용이 없습니다.
          </BaseText>
        )}
      </View>
    </View>
  );
};

export default memo(NoticeDetailContent);

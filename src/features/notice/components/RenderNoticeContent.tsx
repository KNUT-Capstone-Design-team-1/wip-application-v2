import React, { memo, useCallback, useMemo } from 'react';
import { Alert, Linking, View } from 'react-native';
import { BaseText } from '@components/common/BaseText';
import { Image } from '@components/common/CustomImage';
import {
  isSafeHttpUrl,
  NoticeTextSegment,
  parseNoticeLineSegments,
} from '@features/notice/utils/notice_content_parser';
import logger from '@utils/logger';
import { styles } from '../styles/RenderNoticeContent';

// Base64 문자열 탐지용 정규식 (예: {data:image/png;base64,...})
const base64Regex = /^data:image\/[a-zA-Z]+;base64,/;
const MAX_ALERT_URL_LENGTH = 120;

type ParsedNoticeLine =
  | { type: 'empty' }
  | { type: 'image'; uri: string }
  | { type: 'text'; segments: NoticeTextSegment[] };

const RenderNoticeContent = ({ contents }: { contents: string }) => {
  /**
   * 1. 개행 문자 기준으로 줄 단위로 나눈 후
   * 2. 각 줄에서 base64 이미지 여부와 인라인 http/https URL을 분리
   */
  const parsedLines = useMemo<ParsedNoticeLine[]>(
    () =>
      contents.split(/\n|\\n/).map((line) => {
        const trimmed = line.trim();

        if (!trimmed) {
          return { type: 'empty' };
        }

        if (base64Regex.test(trimmed)) {
          return {
            type: 'image',
            uri: trimmed.replace(/[{}]/g, ''),
          };
        }

        return {
          type: 'text',
          segments: parseNoticeLineSegments(trimmed),
        };
      }),
    [contents],
  );

  const handlePressUrl = useCallback((url: string) => {
    if (!isSafeHttpUrl(url)) {
      return;
    }

    const displayUrl =
      url.length > MAX_ALERT_URL_LENGTH
        ? `${url.slice(0, MAX_ALERT_URL_LENGTH - 3)}...`
        : url;

    Alert.alert(
      '외부 링크 이동',
      `외부 브라우저로 이동할까요?\n${displayUrl}`,
      [
        {
          text: '취소',
          style: 'cancel',
        },
        {
          text: '이동',
          onPress: async () => {
            try {
              await Linking.openURL(url);
            } catch (error) {
              logger.error(
                `[NOTICE-CONTENT] Failed to open external URL: ${error}`,
              );
              Alert.alert('오류', '링크를 열 수 없습니다.');
            }
          },
        },
      ],
      { cancelable: true },
    );
  }, []);

  return (
    <View style={styles.container}>
      {parsedLines.map((item, index) => {
        if (item.type === 'empty') {
          // 빈 줄이면 단순 개행
          return (
            <BaseText size={16} weight="medium" key={index}>
              {'\n'}
            </BaseText>
          );
        }

        if (item.type === 'image') {
          return (
            <Image
              key={index}
              source={{ uri: item.uri }}
              style={styles.image}
              contentFit="cover"
            />
          );
        }

        // 일반 텍스트 및 인라인 URL 링크
        return (
          <BaseText key={index} size={16} weight="medium" style={styles.text}>
            {item.segments.map((segment, segIndex) =>
              segment.type === 'url' ? (
                <BaseText
                  key={`${index}-${segIndex}`}
                  size={16}
                  weight="medium"
                  style={styles.linkText}
                  onPress={() => handlePressUrl(segment.value)}
                  accessibilityRole="link"
                >
                  {segment.value}
                </BaseText>
              ) : (
                segment.value
              ),
            )}
          </BaseText>
        );
      })}
    </View>
  );
};

export default memo(RenderNoticeContent);

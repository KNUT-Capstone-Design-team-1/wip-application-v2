import React, { memo } from 'react';
import { View, ActivityIndicator, TouchableOpacity } from 'react-native';
import { BaseText } from '@components/common/BaseText';
import { COLOR } from '@constants/color';
import MarkList from './MarkList';
import { IMarkModalContentProps } from '@features/pill_identification_search/types';
import { styles } from '../../styles/molecules/MarkModalContent';

// 마크 모달 내부 결과 리스트 및 로딩/에러/빈화면 컴포넌트
const MarkModalContent = memo(
  ({
    loading,
    error,
    appliedKeyword,
    markDataList,
    onSelect,
    onResetSearch,
  }: IMarkModalContentProps) => {
    if (error) {
      return (
        <View style={styles.errorState}>
          <View style={styles.errorContainer}>
            <BaseText style={styles.errorText} size={13} weight="bold">
              {error}
            </BaseText>
          </View>
          <TouchableOpacity
            style={styles.resetButton}
            onPress={onResetSearch}
            activeOpacity={0.7}
            accessibilityRole="button"
          >
            <BaseText style={styles.resetButtonText} size={14} weight="bold">
              전체 마크 보기
            </BaseText>
          </TouchableOpacity>
        </View>
      );
    }

    return (
      <View style={styles.markListContainer}>
        {loading ? (
          <View style={styles.loadingContainer}>
            <ActivityIndicator size="large" color={COLOR['primary']} />
            <BaseText style={styles.loadingText} size={16} weight="bold">
              검색 중...
            </BaseText>
          </View>
        ) : markDataList.length === 0 ? (
          <View style={styles.emptyState}>
            <BaseText style={styles.emptyText} size={15} weight="bold">
              {appliedKeyword
                ? `'${appliedKeyword}'에 대한 검색 결과가 없습니다`
                : '표시할 마크가 없습니다'}
            </BaseText>
            {appliedKeyword ? (
              <TouchableOpacity
                style={styles.resetButton}
                onPress={onResetSearch}
                activeOpacity={0.7}
                accessibilityRole="button"
              >
                <BaseText
                  style={styles.resetButtonText}
                  size={14}
                  weight="bold"
                >
                  전체 마크 보기
                </BaseText>
              </TouchableOpacity>
            ) : null}
          </View>
        ) : (
          <MarkList data={markDataList} onSelect={onSelect} />
        )}
      </View>
    );
  },
);

MarkModalContent.displayName = 'MarkModalContent';

export default MarkModalContent;

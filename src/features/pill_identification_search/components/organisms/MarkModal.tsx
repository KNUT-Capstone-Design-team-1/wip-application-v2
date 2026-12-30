import React, { useEffect, useCallback } from 'react';
import {
  View,
  TouchableOpacity,
  TouchableWithoutFeedback,
  Keyboard,
} from 'react-native';
import { BaseText } from '@components/common/BaseText';
import SearchInput from '../molecules/SearchInput';
import Pagination from '../molecules/Pagination';
import MarkModalHeader from '../molecules/MarkModalHeader';
import MarkModalContent from '../molecules/MarkModalContent';
import { styles } from '../../styles/organisms/MarkModal';
import {
  IMarkModalProps,
  MarkData,
} from '@features/pill_identification_search/types';
import { px } from '@utils/responsive';

// 식별 마크 검색 및 선택 모달 컴포넌트 (Organism)
const MarkModal = ({
  onClose,
  searchText,
  appliedKeyword,
  setSearchText,
  markDataList,
  loading,
  error,
  handleSearch,
  handleResetSearch,
  handleMarkSelect,
  loadInitialMarks,
  currentPage,
  totalPages,
  currentGroup,
  handlePageChange,
  handleGroupChange,
}: IMarkModalProps) => {
  // 모달이 열릴 때 초기 데이터 로드
  useEffect(() => {
    loadInitialMarks('');
  }, [loadInitialMarks]);

  // 마크 선택 시 모달 닫기
  const handleSelect = useCallback(
    (mark: MarkData) => {
      handleMarkSelect(mark);
      onClose();
    },
    [handleMarkSelect, onClose],
  );

  const showFilterBanner =
    appliedKeyword !== '' && !loading && !error && markDataList.length > 0;

  return (
    <TouchableWithoutFeedback
      onPress={() => {
        Keyboard.dismiss();
        onClose();
      }}
    >
      <View style={styles.overlay}>
        <TouchableWithoutFeedback
          onPress={(e) => {
            const hasStop = Boolean(e.stopPropagation);
            if (hasStop) {
              e.stopPropagation();
            }
          }}
        >
          <View style={styles.modalBox}>
            {/* 상단 헤더 (그랩바, 닫기버튼, 타이틀) */}
            <MarkModalHeader onClose={onClose} />

            {/* 검색 입력 */}
            <View style={styles.searchWrapper}>
              <SearchInput
                value={searchText}
                onChangeText={setSearchText}
                onSearch={handleSearch}
                onClear={handleResetSearch}
                placeholder="예) A~Z, 꽃, 동물 등"
                disabled={loading}
              />
            </View>

            {/* 검색 적용 상태 배너 및 전체 복귀 버튼 */}
            {showFilterBanner && (
              <View style={styles.filterStatusBar}>
                <BaseText
                  style={styles.filterStatusText}
                  size={13}
                  weight="medium"
                  numberOfLines={1}
                >
                  {`'${appliedKeyword}' 검색 결과`}
                </BaseText>
                <TouchableOpacity
                  style={styles.resetFilterButton}
                  onPress={handleResetSearch}
                  activeOpacity={0.7}
                  accessibilityRole="button"
                  accessibilityLabel="전체 마크 보기"
                  hitSlop={{
                    top: px(6),
                    bottom: px(6),
                    left: px(8),
                    right: px(8),
                  }}
                >
                  <BaseText
                    style={styles.resetFilterButtonText}
                    size={12}
                    weight="bold"
                  >
                    전체 보기
                  </BaseText>
                </TouchableOpacity>
              </View>
            )}

            {/* 마크 리스트 / 로딩 / 에러 / 빈화면 */}
            <MarkModalContent
              loading={loading}
              error={error}
              appliedKeyword={appliedKeyword}
              markDataList={markDataList}
              onSelect={handleSelect}
              onResetSearch={handleResetSearch}
            />

            {/* 페이지네이션 */}
            {!loading && markDataList.length > 0 && totalPages > 1 && (
              <Pagination
                totalPages={totalPages}
                page={currentPage}
                setPage={handlePageChange}
                currentGroup={currentGroup}
                setCurrentGroup={handleGroupChange}
              />
            )}
          </View>
        </TouchableWithoutFeedback>
      </View>
    </TouchableWithoutFeedback>
  );
};

export default MarkModal;

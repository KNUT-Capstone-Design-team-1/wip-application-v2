import { StyleSheet } from 'react-native';
import { px } from '@utils/responsive';
import { COLOR, COLOR_BG, COLOR_TEXT } from '@constants/color';

// 마크 모달 내부 콘텐츠(리스트/로딩/빈화면/에러) 스타일
export const styles = StyleSheet.create({
  errorState: {
    flex: 1,
    alignItems: 'center',
    paddingTop: px(24),
  },
  errorContainer: {
    width: '100%',
    backgroundColor: '#fee',
    padding: px(10),
    borderRadius: px(6),
    marginBottom: px(16),
  },
  errorText: {
    color: COLOR['error'],
    textAlign: 'center',
  },
  markListContainer: {
    flex: 1,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingText: {
    marginTop: px(10),
    color: COLOR_TEXT['sub'],
  },
  emptyState: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: px(60),
    gap: px(16),
  },
  emptyText: {
    color: COLOR_TEXT['sub'],
    textAlign: 'center',
  },
  resetButton: {
    paddingHorizontal: px(18),
    paddingVertical: px(10),
    borderRadius: px(10),
    backgroundColor: COLOR_BG['btnPrimary'],
  },
  resetButtonText: {
    color: COLOR_TEXT['white'],
  },
});

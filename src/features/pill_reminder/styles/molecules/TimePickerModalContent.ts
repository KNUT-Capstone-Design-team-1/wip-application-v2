import { StyleSheet } from 'react-native';
import { COLOR, COLOR_BG, COLOR_LINE, COLOR_TEXT } from '@constants/color';
import { px } from '@utils/responsive';

// 복용 시간 스마트 피커 모달 컨텐츠 스타일
export const styles = StyleSheet.create({
  // 중앙 메인 시간 디스플레이
  displayCard: {
    backgroundColor: 'transparent',
    alignItems: 'center',
    marginBottom: px(18),
  },
  periodToggleContainer: {
    flexDirection: 'row',
    backgroundColor: COLOR_BG.surface,
    borderRadius: px(10),
    padding: px(3),
    marginBottom: px(12),
    borderWidth: 1,
    borderColor: COLOR_LINE.border,
  },
  periodTab: {
    paddingHorizontal: px(20),
    paddingVertical: px(6),
    borderRadius: px(7),
  },
  periodTabActive: {
    backgroundColor: COLOR.primary,
  },
  periodTabText: {
    color: COLOR_TEXT.sub,
  },
  periodTabTextActive: {
    color: COLOR.white,
  },

  // 시/분 컬럼 컨테이너 및 콜론
  timeColumnsContainer: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'center',
    gap: px(12),
    marginTop: px(4),
  },
  colonText: {
    color: COLOR_TEXT.sub,
    marginTop: px(14),
  },
});

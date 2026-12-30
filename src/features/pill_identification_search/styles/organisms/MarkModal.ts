import { StyleSheet, Dimensions } from 'react-native';
import { px } from '@utils/responsive';
import { COLOR, COLOR_BG, COLOR_TEXT } from '@constants/color';

const { height } = Dimensions.get('window');

// 식별 마크 모달 레이아웃 스타일
export const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.6)',
    justifyContent: 'flex-end',
  },
  modalBox: {
    backgroundColor: COLOR['white'],
    paddingTop: px(12),
    paddingHorizontal: px(20),
    paddingBottom: px(40),
    borderTopLeftRadius: px(24),
    borderTopRightRadius: px(24),
    width: '100%',
    height: height * 0.85,
    elevation: 6,
  },
  searchWrapper: {
    marginBottom: px(12),
  },
  filterStatusBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: px(8),
    marginBottom: px(10),
    paddingHorizontal: px(4),
  },
  filterStatusText: {
    flex: 1,
    color: COLOR_TEXT['sub'],
  },
  resetFilterButton: {
    paddingHorizontal: px(10),
    paddingVertical: px(5),
    borderRadius: px(12),
    backgroundColor: COLOR_BG['base'],
  },
  resetFilterButtonText: {
    color: COLOR_TEXT['subTitle'],
  },
});

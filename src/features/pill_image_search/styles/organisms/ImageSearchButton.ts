import { StyleSheet } from 'react-native';
import { COLOR_BG, COLOR_LINE, COLOR_TEXT } from '@constants/color';
import { px } from '@utils/responsive';

export const styles = StyleSheet.create({
  footerContainer: {
    width: '100%',
    backgroundColor: COLOR_BG['surface'],
    paddingHorizontal: px(20),
    paddingTop: px(12),
    borderTopWidth: 1,
    borderTopColor: COLOR_LINE['border'],
    alignItems: 'center',
  },
  buttonWrapper: {
    width: '100%',
    maxWidth: 600,
    alignSelf: 'center',
  },
  searchButton: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: px(8),
    width: '100%',
    height: px(52),
    borderRadius: px(12),
    backgroundColor: COLOR_BG['btnPrimary'],
  },
  searchButtonText: {
    color: COLOR_TEXT['white'],
  },
});

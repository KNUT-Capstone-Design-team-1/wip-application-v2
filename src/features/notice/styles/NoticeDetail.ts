import { StyleSheet } from 'react-native';
import { px } from '@utils/responsive';
import { COLOR_BG, COLOR_TEXT } from '@constants/color';
import { screenPadding } from '@constants/size';

export const styles = StyleSheet.create({
  scrollViewWrapper: {
    backgroundColor: COLOR_BG['surface'],
    flex: 1,
    paddingHorizontal: screenPadding.horizontal,
    paddingTop: screenPadding.top,
    paddingBottom: px(20),
  },
  stateContainer: {
    backgroundColor: COLOR_BG['surface'],
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: screenPadding.horizontal,
  },
  emptyText: {
    color: COLOR_TEXT['sub'],
    textAlign: 'center',
  },
});

import { StyleSheet } from 'react-native';
import { COLOR, COLOR_BG } from '@constants/color';
import { screenPadding } from '@constants/size';
import { px } from '@utils/responsive';
import { PILL_DETAIL_ACTION_GAP } from '../../constants/pill_detail';

export const styles = StyleSheet.create({
  headerWrapper: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: screenPadding.horizontal,
    backgroundColor: COLOR_BG['surface'],
  },
  nameScrollWrapper: { marginRight: px(8) },
  nameViewWrapper: { paddingRight: px(8) },
  name: {
    color: COLOR['black'],
    flex: 1,
  },
  gradiant: {
    position: 'absolute',
    right: 0,
    width: '30%',
    height: '100%',
  },
  actionButtons: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: PILL_DETAIL_ACTION_GAP,
  },
  saveButton: {},
});

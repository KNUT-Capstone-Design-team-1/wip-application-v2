import { StyleSheet } from 'react-native';
import { COLOR_BG } from '@constants/color';
import { screenPadding } from '@constants/size';
import { px } from '@utils/responsive';

export const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLOR_BG['surface'],
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    paddingHorizontal: screenPadding.horizontal,
    paddingTop: px(12),
  },
  innerContent: {
    flex: 1,
    width: '100%',
    maxWidth: 600,
    alignSelf: 'center',
    justifyContent: 'space-between',
  },
  guideButton: {
    position: 'absolute',
    top: px(10),
    right: px(16),
    zIndex: 5,
    padding: px(4),
  },
});

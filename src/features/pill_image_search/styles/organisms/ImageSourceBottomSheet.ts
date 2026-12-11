import { StyleSheet } from 'react-native';
import { COLOR_BG, COLOR_LINE, COLOR_TEXT } from '@constants/color';
import { px } from '@utils/responsive';

export const styles = StyleSheet.create({
  bottomSheetContainer: {
    paddingHorizontal: px(20),
    backgroundColor: COLOR_BG['surface'],
  },
  contentWrapper: {
    width: '100%',
    maxWidth: 600,
    alignSelf: 'center',
  },
  header: {
    paddingBottom: px(16),
  },
  title: {
    color: COLOR_TEXT['title'],
  },
  subtitle: {
    color: COLOR_TEXT['sub'],
    marginTop: px(4),
  },
  actionButtonsWrapper: {
    gap: px(12),
  },
  button: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: px(8),
    width: '100%',
    height: px(52),
    borderRadius: px(12),
  },
  buttonText: {
    color: COLOR_TEXT['white'],
  },
  divider: {
    width: '100%',
    height: 1,
    backgroundColor: COLOR_LINE['border'],
    marginTop: px(18),
    marginBottom: px(14),
  },
  explorerButtonWrapper: {
    alignItems: 'flex-end',
    justifyContent: 'center',
    gap: px(4),
    paddingBottom: px(4),
  },
  explorerInfoText: {
    color: COLOR_TEXT['label'],
  },
  explorerButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: px(32),
  },
  explorerButtonText: {
    color: COLOR_TEXT['body'],
  },
});

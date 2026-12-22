import { StyleSheet } from 'react-native';
import { COLOR, COLOR_BG, COLOR_TEXT } from '@constants/color';
import { px } from '@utils/responsive';

export const styles = StyleSheet.create({
  alertOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.6)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  alertBox: {
    backgroundColor: COLOR_BG['surface'],
    borderRadius: px(16),
    width: '80%',
    maxWidth: px(360),
    paddingTop: px(24),
    paddingHorizontal: px(20),
    paddingBottom: px(20),
    alignItems: 'center',
    elevation: 5,
    shadowColor: COLOR['shadow'],
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 3.84,
  },
  alertTitle: {
    color: COLOR_TEXT['title'],
    marginBottom: px(12),
  },
  alertMessage: {
    color: COLOR_TEXT['body'],
    textAlign: 'center',
    lineHeight: px(22),
    marginBottom: px(24),
  },
  alertButtonRow: {
    flexDirection: 'row',
    width: '100%',
    gap: px(12),
  },
  alertButton: {
    flex: 1,
    height: px(46),
    borderRadius: px(12),
    alignItems: 'center',
    justifyContent: 'center',
  },
  alertCancelButton: {
    backgroundColor: COLOR_BG['btnGray'],
  },
  alertConfirmButton: {
    backgroundColor: COLOR_BG['btnPrimary'],
  },
  alertCancelText: {
    color: COLOR['white'],
  },
  alertConfirmText: {
    color: COLOR['white'],
  },
});

import { StyleSheet } from 'react-native';
import { COLOR, COLOR_BG, COLOR_TEXT } from '@constants/color';
import { px } from '@utils/responsive';

export const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: COLOR_BG['camera'],
    justifyContent: 'space-between',
  },
  header: {
    paddingHorizontal: px(16),
    paddingBottom: px(12),
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    zIndex: 10,
  },
  headerButton: {
    width: px(38),
    height: px(38),
    borderRadius: px(19),
    backgroundColor: 'rgba(255, 255, 255, 0.14)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.16)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerSpacer: {
    width: px(38),
    height: px(38),
  },
  headerCenter: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: px(8),
  },
  headerTitle: {
    color: COLOR_TEXT['white'],
  },
  stepBadge: {
    paddingHorizontal: px(8),
    paddingVertical: px(3),
    borderRadius: px(99),
    backgroundColor: 'rgba(250, 204, 21, 0.2)',
    borderWidth: 1,
    borderColor: COLOR['guide'],
  },
  stepBadgeText: {
    color: COLOR['guide'],
  },
  stageArea: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    position: 'relative',
  },
  loadingBox: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: px(10),
  },
  loadingText: {
    color: 'rgba(255, 255, 255, 0.72)',
  },
  imageWrapper: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  cropFrameOverlay: {
    position: 'absolute',
    zIndex: 4,
  },
  cropCorner: {
    position: 'absolute',
    width: '18%',
    height: '18%',
    borderColor: COLOR['guide'],
  },
  topLeft: {
    top: 0,
    left: 0,
    borderTopWidth: px(3),
    borderLeftWidth: px(3),
    borderTopLeftRadius: px(12),
  },
  topRight: {
    top: 0,
    right: 0,
    borderTopWidth: px(3),
    borderRightWidth: px(3),
    borderTopRightRadius: px(12),
  },
  bottomLeft: {
    bottom: 0,
    left: 0,
    borderBottomWidth: px(3),
    borderLeftWidth: px(3),
    borderBottomLeftRadius: px(12),
  },
  bottomRight: {
    bottom: 0,
    right: 0,
    borderBottomWidth: px(3),
    borderRightWidth: px(3),
    borderBottomRightRadius: px(12),
  },
  gridLineVertical: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    width: 1,
    backgroundColor: COLOR['white'],
  },
  gridLineHorizontal: {
    position: 'absolute',
    left: 0,
    right: 0,
    height: 1,
    backgroundColor: COLOR['white'],
  },
  footer: {
    paddingHorizontal: px(20),
    paddingTop: px(14),
    gap: px(12),
    zIndex: 10,
  },
  guideCaption: {
    color: 'rgba(255, 255, 255, 0.85)',
    textAlign: 'center',
  },
  lowResWarning: {
    color: COLOR['guide'],
    textAlign: 'center',
  },
  buttonRow: {
    flexDirection: 'row',
    gap: px(10),
  },
  cancelButton: {
    flex: 1,
    height: px(48),
    borderRadius: px(12),
    backgroundColor: 'rgba(255, 255, 255, 0.14)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  cancelButtonText: {
    color: COLOR_TEXT['white'],
  },
  confirmButton: {
    flex: 2,
    height: px(48),
    borderRadius: px(12),
    backgroundColor: COLOR['primary'],
    alignItems: 'center',
    justifyContent: 'center',
  },
  confirmButtonDisabled: {
    opacity: 0.5,
  },
  confirmButtonText: {
    color: COLOR_TEXT['white'],
  },
});

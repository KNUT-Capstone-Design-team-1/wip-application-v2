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
    paddingHorizontal: px(20),
    paddingBottom: px(12),
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    zIndex: 10,
  },
  headerSpacer: {
    width: px(36),
    height: px(36),
  },
  headerTitle: {
    color: COLOR_TEXT['white'],
  },
  closeButton: {
    width: px(36),
    height: px(36),
    borderRadius: px(18),
    backgroundColor: 'rgba(255, 255, 255, 0.16)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  viewerArea: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  imageStage: {
    borderRadius: px(16),
    overflow: 'hidden',
    backgroundColor: 'rgba(255, 255, 255, 0.04)',
  },
  image: {
    width: '100%',
    height: '100%',
  },
  footer: {
    paddingHorizontal: px(20),
    paddingTop: px(12),
    alignItems: 'center',
    gap: px(12),
  },
  switchChips: {
    flexDirection: 'row',
    gap: px(10),
    padding: px(4),
    borderRadius: px(99),
    backgroundColor: 'rgba(255, 255, 255, 0.12)',
  },
  switchChip: {
    paddingHorizontal: px(18),
    paddingVertical: px(8),
    borderRadius: px(99),
  },
  switchChipActive: {
    backgroundColor: COLOR['primary'],
  },
  switchChipText: {
    color: 'rgba(255, 255, 255, 0.78)',
  },
  switchChipTextActive: {
    color: COLOR_TEXT['white'],
  },
  hintText: {
    color: 'rgba(255, 255, 255, 0.65)',
    textAlign: 'center',
  },
});

import { StyleSheet } from 'react-native';
import { COLOR, COLOR_BG } from '@constants/color';
import { px } from '@utils/responsive';
import { MARKER_CLUSTER_SIZE } from '@features/nearby_pharmacy/constants/map';

export const styles = StyleSheet.create({
  markerWrapper: {
    width: MARKER_CLUSTER_SIZE,
    height: MARKER_CLUSTER_SIZE,
    borderRadius: MARKER_CLUSTER_SIZE / 2,
    backgroundColor: COLOR['marker'],
    borderColor: COLOR['white'],
    borderWidth: 2,
    justifyContent: 'center',
    alignItems: 'center',
  },
  clusterCount: {
    color: COLOR_BG['surface'],
    fontSize: px(13),
    fontWeight: 'bold',
    includeFontPadding: false,
  },
});

import { COLOR, COLOR_TEXT } from '@constants/color';
import { px } from '@utils/responsive';
import { StyleSheet } from 'react-native';

export const styles = StyleSheet.create({
  container: { flexDirection: 'column', gap: px(8) },
  image: {
    width: px(200),
    height: px(200),
    borderRadius: px(8),
    alignSelf: 'center',
  },
  text: { color: COLOR_TEXT['body'], lineHeight: px(22) },
  linkText: {
    color: COLOR.item,
    lineHeight: px(22),
    textDecorationLine: 'underline',
  },
});

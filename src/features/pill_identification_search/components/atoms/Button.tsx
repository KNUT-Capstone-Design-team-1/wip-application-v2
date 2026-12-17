import React from 'react';
import { BaseText } from '@components/common/BaseText';
import { COLOR } from '@constants/color';
import { IButtonProps } from '@features/pill_identification_search/types';
import { styles } from '../../styles/atoms/Button';
import { Pressable } from 'react-native';

// 식별 검색 공용 버튼 컴포넌트 (Atom)
const Button = ({
  background = COLOR['primary'],
  color = '#fff',
  width = '50%',
  label,
  pressHandler,
}: IButtonProps) => {
  return (
    <Pressable
      onPress={pressHandler}
      style={({ pressed }) => [
        styles.button,
        { width: width, backgroundColor: background },
        pressed && { transform: [{ scale: 0.95 }], opacity: 0.9 },
      ]}
    >
      <BaseText
        style={[styles.label, { color: color }]}
        size={18}
        weight="bold"
      >
        {label}
      </BaseText>
    </Pressable>
  );
};

export default Button;

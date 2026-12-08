import { fontPx } from '@utils/responsive';
import { forwardRef } from 'react';
import { Text } from 'react-native';
import type { TextProps, TextStyle, TextInstance } from 'react-native';
type TBaseTextWeight = 'regular' | 'medium' | 'semiBold' | 'bold';

export interface IBaseTextProps extends TextProps {
  fontFamily?: string;
  weight?: TBaseTextWeight;
  size?: number;
  minSize?: number;
  maxSize?: number;
  factor?: number;
  children?: React.ReactNode;
}

const WEIGHT_MAP: Record<TBaseTextWeight, TextStyle['fontWeight']> = {
  regular: '400',
  medium: '500',
  semiBold: '600',
  bold: '700',
};

/**
 * 가장 기본적인 텍스트 컴포넌트
 * - NativeAsset 등 상위 HOC의 ref 주입 지원을 위해 forwardRef 적용
 * @param fontFamily - 폰트 패밀리 (기본값: 'Pretendard')
 * @param weight - 폰트 두께 (기본값: 'medium')
 * @param size - 폰트 크기 (기본값: px(12))
 * @param minSize - 최소 폰트 크기 (기본값: undefined)
 * @param maxSize - 최대 폰트 크기 (기본값: undefined)
 * @param factor - 폰트 크기 스케일 비율 (기본값: 1)
 * @param style - 스타일 (기본값: undefined)
 * @param children - 텍스트 내용 (기본값: undefined)
 * @param props - Text 컴포넌트의 props
 * @returns
 */
export const BaseText = forwardRef<TextInstance, IBaseTextProps>(
  (
    {
      fontFamily = 'Pretendard',
      weight = 'medium',
      size = 12,
      minSize,
      maxSize,
      factor = 1,
      style,
      children,
      ...props
    },
    ref,
  ) => {
    return (
      <Text
        ref={ref}
        style={[
          {
            fontFamily: fontFamily,
            fontWeight: WEIGHT_MAP[weight],
            fontSize: fontPx(size, factor, minSize, maxSize),
            includeFontPadding: false,
            textAlignVertical: 'center',
          },
          style,
        ]}
        {...props}
      >
        {children}
      </Text>
    );
  },
);

BaseText.displayName = 'BaseText';

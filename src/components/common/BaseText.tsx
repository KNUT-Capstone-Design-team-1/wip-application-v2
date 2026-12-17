import { fontPx } from '@utils/responsive';
import { forwardRef, memo } from 'react';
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

// scaleRatio가 고정 상수이므로 (폰트·두께·크기) 조합별 기본 스타일 객체를 재사용해 매 렌더 할당 제거
const baseTextStyleCache = new Map<string, TextStyle>();

export const getBaseTextStyle = (
  fontFamily: string,
  weight: TBaseTextWeight,
  size: number,
  factor: number,
  minSize?: number,
  maxSize?: number,
): TextStyle => {
  const cacheKey = `${fontFamily}|${weight}|${size}|${factor}|${minSize ?? ''}|${maxSize ?? ''}`;
  let cached = baseTextStyleCache.get(cacheKey);
  if (!cached) {
    cached = {
      fontFamily,
      fontWeight: WEIGHT_MAP[weight],
      fontSize: fontPx(size, factor, minSize, maxSize),
      includeFontPadding: false,
      textAlignVertical: 'center',
    };
    baseTextStyleCache.set(cacheKey, cached);
  }
  return cached;
};

/**
 * 가장 기본적인 텍스트 컴포넌트
 * - NativeAsset 등 상위 HOC의 ref 주입 지원을 위해 forwardRef 적용
 * - React.memo + 기본 스타일 캐싱으로 리스트·화면 리렌더 시 불필요한 재연산 및 객체 할당 방지
 */
const BaseTextComponent = forwardRef<TextInstance, IBaseTextProps>(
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
    const baseStyle = getBaseTextStyle(
      fontFamily,
      weight,
      size,
      factor,
      minSize,
      maxSize,
    );

    return (
      <Text
        ref={ref}
        style={style !== undefined ? [baseStyle, style] : baseStyle}
        {...props}
      >
        {children}
      </Text>
    );
  },
);

BaseTextComponent.displayName = 'BaseText';

export const BaseText = memo(BaseTextComponent);
BaseText.displayName = 'BaseText';

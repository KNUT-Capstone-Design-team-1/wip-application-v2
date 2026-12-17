import { BaseBottomSheet } from '../src/components/common/BaseBottomSheet';

const mockUseWindowDimensions = jest.fn(() => ({ width: 360, height: 800 }));
const mockUseSafeAreaInsets = jest.fn(() => ({
  top: 24,
  bottom: 16,
  left: 0,
  right: 0,
}));
const mockUsePanGesture = jest.fn();

jest.mock('react', () => ({
  ...jest.requireActual('react'),
  useState: (initial: unknown) => [initial, jest.fn()],
  useCallback: (cb: unknown) => cb,
}));

jest.mock('react-native', () => ({
  View: 'View',
  TouchableWithoutFeedback: 'TouchableWithoutFeedback',
  BackHandler: { addEventListener: jest.fn(() => ({ remove: jest.fn() })) },
  Platform: { OS: 'android' },
  StyleSheet: {
    absoluteFill: {},
    create: (s: unknown) => s,
  },
  Dimensions: { get: () => ({ width: 360, height: 800 }) },
  useWindowDimensions: () => mockUseWindowDimensions(),
}));

jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => mockUseSafeAreaInsets(),
}));

jest.mock('react-native-reanimated', () => ({
  __esModule: true,
  default: { View: 'Animated.View' },
  Easing: {
    in: (fn: unknown) => fn,
    out: (fn: unknown) => fn,
    cubic: jest.fn(),
  },
  cancelAnimation: jest.fn(),
  useAnimatedStyle: jest.fn(() => ({})),
  useSharedValue: jest.fn((v: unknown) => ({ value: v })),
  withSpring: jest.fn((v: unknown) => v),
  withTiming: jest.fn((v: unknown) => v),
}));

jest.mock('react-native-gesture-handler', () => ({
  GestureDetector: 'GestureDetector',
  usePanGesture: (...args: unknown[]) => mockUsePanGesture(...args),
}));

jest.mock('react-native-worklets', () => ({
  scheduleOnRN: jest.fn(),
}));

describe('T-12 G-09: BaseBottomSheet 닫힘 상태 훅 격리', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('visible=false일 때 null을 반환하며 useWindowDimensions·useSafeAreaInsets·usePanGesture를 호출하지 않는다', () => {
    const result = BaseBottomSheet({
      visible: false,
      onClose: jest.fn(),
    });

    expect(result).toBeNull();
    expect(mockUseWindowDimensions).not.toHaveBeenCalled();
    expect(mockUseSafeAreaInsets).not.toHaveBeenCalled();
    expect(mockUsePanGesture).not.toHaveBeenCalled();
  });
});

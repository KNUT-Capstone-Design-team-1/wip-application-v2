import React, { useEffect, useRef, useState, useCallback } from 'react';
import {
  View,
  TouchableWithoutFeedback,
  BackHandler,
  Platform,
  StyleProp,
  ViewStyle,
  useWindowDimensions,
  StyleSheet,
} from 'react-native';
import Animated, {
  Easing,
  cancelAnimation,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import { scheduleOnRN } from 'react-native-worklets';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { styles } from './styles/BaseBottomSheet';
import { px } from '@utils/responsive';

export interface IBaseBottomSheetProps {
  // 바텀시트 표시 여부
  visible: boolean;
  // 닫기 핸들러
  onClose: () => void;
  // 바텀시트 내부 컨텐츠
  children?: React.ReactNode;
  // 백드롭 커스텀 스타일
  backdropStyle?: StyleProp<ViewStyle>;
  // 바텀시트 메인 뷰 컨테이너 커스텀 스타일
  containerStyle?: StyleProp<ViewStyle>;
  // 애니메이션 지속 시간 (ms, 기본값: 300)
  animationDuration?: number;
  // 백드롭 터치 시 닫기 여부 (기본값: true)
  closeOnBackdropPress?: boolean;
  // 안드로이드 하드웨어 뒤로가기 키 입력 시 닫기 여부 (기본값: true)
  closeOnBackHandler?: boolean;
  // 아래로 드래그하여 닫기 제스처 활성화 여부 (기본값: true)
  enablePanDownToClose?: boolean;
  // 드래그 제스처 적용 대상 ('handle': 상단 핸들바에만 적용, 'sheet': 시트 전체에 적용, 기본값: 'handle')
  panGestureTarget?: 'handle' | 'sheet';
  // 상단 드래그 핸들 바(그랩바) 표시 여부 (기본값: true)
  showDragHandle?: boolean;
  // 드래그 핸들 바 커스텀 스타일
  dragHandleStyle?: StyleProp<ViewStyle>;
  // Safe Area Insets 하단 패딩 자동 적용 여부 (기본값: true)
  enableSafeArea?: boolean;
  // Edge-to-edge 환경에서 Status Bar를 가리지 않도록 상단 Safe Area 및 최대 높이 자동 제한 여부 (기본값: true)
  enableTopSafeArea?: boolean;
  // 바텀시트 최대 높이 (기본값: screenHeight - insets.top)
  maxHeight?: ViewStyle['maxHeight'];
  // 상단 여백 오프셋 (기본값: 0)
  topOffset?: number;
  // 열림 애니메이션 완료 콜백
  onOpenComplete?: () => void;
  // 닫힘 애니메이션 완료 콜백
  onCloseComplete?: () => void;
}

interface IBaseBottomSheetContentProps extends IBaseBottomSheetProps {
  onFinishClose: () => void;
}

// 시트가 실제로 열려 있는 동안에만 치수·SafeArea·Reanimated·RNGH 훅을 마운트한다.
const BaseBottomSheetContent: React.FC<IBaseBottomSheetContentProps> = ({
  visible,
  onClose,
  onFinishClose,
  children,
  backdropStyle,
  containerStyle,
  animationDuration = 300,
  closeOnBackdropPress = true,
  closeOnBackHandler = true,
  enablePanDownToClose = true,
  panGestureTarget = 'handle',
  showDragHandle = true,
  dragHandleStyle,
  enableSafeArea = true,
  enableTopSafeArea = true,
  maxHeight,
  topOffset = 0,
  onOpenComplete,
  onCloseComplete,
}) => {
  const { height: screenHeight } = useWindowDimensions();
  const insets = useSafeAreaInsets();

  const fadeAnim = useSharedValue(0);
  const slideAnim = useSharedValue(screenHeight);
  const screenHeightShared = useSharedValue(screenHeight);
  const isClosingShared = useSharedValue(false);

  const isClosingRef = useRef(false);

  // 비메모 콜백 참조 변경으로 열기/닫기 애니메이션이 재실행되지 않도록 ref로 격리한다.
  const onCloseRef = useRef(onClose);
  const onOpenCompleteRef = useRef(onOpenComplete);
  const onCloseCompleteRef = useRef(onCloseComplete);
  const onFinishCloseRef = useRef(onFinishClose);
  const animationDurationRef = useRef(animationDuration);

  useEffect(() => {
    onCloseRef.current = onClose;
    onOpenCompleteRef.current = onOpenComplete;
    onCloseCompleteRef.current = onCloseComplete;
    onFinishCloseRef.current = onFinishClose;
    animationDurationRef.current = animationDuration;
  });

  useEffect(() => {
    screenHeightShared.set(screenHeight);
  }, [screenHeight, screenHeightShared]);

  // Status Bar를 가리지 않도록 상단 안전 영역 마진 및 최대 높이 계산
  const topSafetyMargin = (enableTopSafeArea ? insets.top : 0) + topOffset;
  const defaultMaxHeight = screenHeight - topSafetyMargin;
  const resolvedMaxHeight = maxHeight ?? defaultMaxHeight;

  const notifyOpenComplete = useCallback(() => {
    onOpenCompleteRef.current?.();
  }, []);

  const completeClose = useCallback(() => {
    isClosingRef.current = false;
    isClosingShared.set(false);
    onFinishCloseRef.current();
    onCloseRef.current();
    onCloseCompleteRef.current?.();
  }, [isClosingShared]);

  const runOpenAnimation = useCallback(() => {
    const duration = animationDurationRef.current;
    fadeAnim.set(
      withTiming(1, {
        duration,
        easing: Easing.out(Easing.cubic),
      }),
    );
    slideAnim.set(
      withTiming(
        0,
        {
          duration,
          easing: Easing.out(Easing.cubic),
        },
        (finished) => {
          'worklet';
          if (finished) {
            scheduleOnRN(notifyOpenComplete);
          }
        },
      ),
    );
  }, [fadeAnim, notifyOpenComplete, slideAnim]);

  const runCloseAnimation = useCallback(() => {
    if (isClosingRef.current) return;
    isClosingRef.current = true;
    isClosingShared.set(true);

    const duration = animationDurationRef.current;
    fadeAnim.set(
      withTiming(0, {
        duration,
        easing: Easing.in(Easing.cubic),
      }),
    );
    slideAnim.set(
      withTiming(
        screenHeightShared.get(),
        {
          duration,
          easing: Easing.in(Easing.cubic),
        },
        (finished) => {
          'worklet';
          if (finished) {
            scheduleOnRN(completeClose);
          }
        },
      ),
    );
  }, [completeClose, fadeAnim, isClosingShared, screenHeightShared, slideAnim]);

  // 마운트 시 열기 애니메이션을 정확히 1회만 실행 (키보드 resize·콜백 변경 시 재실행 방지)
  useEffect(() => {
    runOpenAnimation();
  }, [runOpenAnimation]);

  // 외부 visible prop 전환 대응 (false -> 닫기, 닫히는 중 다시 true -> 열기 복구)
  useEffect(() => {
    if (!visible) {
      runCloseAnimation();
    } else if (isClosingRef.current) {
      isClosingRef.current = false;
      isClosingShared.set(false);
      runOpenAnimation();
    }
  }, [visible, isClosingShared, runCloseAnimation, runOpenAnimation]);

  // 안드로이드 하드웨어 뒤로가기 버튼 처리
  useEffect(() => {
    if (Platform.OS !== 'android' || !closeOnBackHandler) return;

    const onBackPress = () => {
      runCloseAnimation();
      return true;
    };

    const subscription = BackHandler.addEventListener(
      'hardwareBackPress',
      onBackPress,
    );

    return () => subscription.remove();
  }, [closeOnBackHandler, runCloseAnimation]);

  // UI 스레드 워크릿 기반 드래그 닫기 제스처 (JS 스레드 왕복 없음)
  const panGesture = usePanGesture({
    enabled: enablePanDownToClose && visible,
    activeOffsetY: panGestureTarget === 'handle' ? 0 : 4,
    failOffsetX: panGestureTarget === 'handle' ? undefined : [-12, 12],
    onActivate: () => {
      'worklet';
      if (isClosingShared.get()) return;
      cancelAnimation(slideAnim);
      cancelAnimation(fadeAnim);
    },
    onUpdate: (event) => {
      'worklet';
      if (isClosingShared.get()) return;
      const dy = event.translationY;
      if (dy > 0) {
        slideAnim.set(dy);
        const denominator = Math.max(1, screenHeightShared.get() * 0.4);
        const progress = Math.max(0, Math.min(1, 1 - dy / denominator));
        fadeAnim.set(progress);
      } else {
        slideAnim.set(dy * 0.15);
      }
    },
    onDeactivate: (event) => {
      'worklet';
      if (isClosingShared.get()) return;
      const dy = event.translationY;
      const vy = event.velocityY;
      // RNGH velocityY 단위는 px/s (구 PanResponder vy 0.5 px/ms = 500 px/s)
      const shouldClose =
        !event.canceled && (dy > 100 || (dy > 30 && vy > 500));

      if (shouldClose) {
        scheduleOnRN(runCloseAnimation);
      } else {
        slideAnim.set(withSpring(0, { damping: 20, stiffness: 200 }));
        fadeAnim.set(withTiming(1, { duration: 150 }));
      }
    },
  });

  const backdropAnimatedStyle = useAnimatedStyle(() => ({
    opacity: fadeAnim.get(),
  }));

  const sheetAnimatedStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: slideAnim.get() }],
  }));

  const grabberView = showDragHandle ? (
    <View style={styles.grabberContainer}>
      <View style={[styles.grabber, dragHandleStyle]} />
    </View>
  ) : null;

  const sheetBody = (
    <Animated.View
      style={[
        styles.sheetContainer,
        {
          maxHeight: resolvedMaxHeight,
        },
        enableSafeArea && {
          paddingBottom: Math.max(insets.bottom, px(16)),
        },
        containerStyle,
        sheetAnimatedStyle,
      ]}
    >
      {/* 상단 드래그 핸들 바 (핸들바 전용 제스처 연결) */}
      {grabberView &&
        (enablePanDownToClose && panGestureTarget === 'handle' ? (
          <GestureDetector gesture={panGesture}>{grabberView}</GestureDetector>
        ) : (
          grabberView
        ))}
      {children}
    </Animated.View>
  );

  return (
    <View style={styles.overlay}>
      {/* BackDrop (fade animation) */}
      <Animated.View
        style={[styles.backdrop, backdropStyle, backdropAnimatedStyle]}
      >
        <TouchableWithoutFeedback
          onPress={closeOnBackdropPress ? runCloseAnimation : undefined}
        >
          <View style={StyleSheet.absoluteFill} />
        </TouchableWithoutFeedback>
      </Animated.View>

      {/* Main View Sheet */}
      {enablePanDownToClose && panGestureTarget === 'sheet' ? (
        <GestureDetector gesture={panGesture}>{sheetBody}</GestureDetector>
      ) : (
        sheetBody
      )}
    </View>
  );
};

/**
 * 범용 바텀시트 컴포넌트
 * - 닫혀 있을 때는 내부 훅(`useWindowDimensions`, `useSafeAreaInsets` 등)을 마운트하지 않아
 *   키보드 리사이즈 시 불필요한 전역 리렌더를 완전히 차단한다.
 * - Reanimated 4 + RNGH 3 워크릿 기반으로 드래그 제스처와 슬라이드 애니메이션을 UI 스레드에서 처리한다.
 */
export const BaseBottomSheet: React.FC<IBaseBottomSheetProps> = (props) => {
  const [isRendered, setIsRendered] = useState(props.visible);
  const [prevVisible, setPrevVisible] = useState(props.visible);

  if (props.visible !== prevVisible) {
    setPrevVisible(props.visible);
    if (props.visible) {
      setIsRendered(true);
    }
  }

  const handleFinishClose = useCallback(() => {
    setIsRendered(false);
  }, []);

  if (!isRendered) {
    return null;
  }

  return (
    <BaseBottomSheetContent {...props} onFinishClose={handleFinishClose} />
  );
};

export default BaseBottomSheet;

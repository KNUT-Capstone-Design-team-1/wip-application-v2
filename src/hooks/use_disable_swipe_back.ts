import { useEffect } from 'react';
import { Platform } from 'react-native';
import { useNavigation } from 'expo-router';

// 동일 스택 화면에서 복수 오버레이가 열릴 때 조기 해제를 막는 참조 카운터
const gestureLockCounts = new WeakMap<object, number>();

/**
 * iOS 스택 화면 내부에서 바텀시트·오버레이가 열려 있는 동안
 * 네이티브 스와이프 뒤로가기(gestureEnabled)를 임시 비활성화합니다.
 */
export const useDisableSwipeBack = (disabled: boolean) => {
  const navigation = useNavigation();

  useEffect(() => {
    if (Platform.OS !== 'ios' || !disabled) {
      return;
    }

    const currentCount = gestureLockCounts.get(navigation) ?? 0;
    gestureLockCounts.set(navigation, currentCount + 1);
    if (currentCount === 0) {
      navigation.setOptions({ gestureEnabled: false });
    }

    return () => {
      const nextCount = Math.max(
        0,
        (gestureLockCounts.get(navigation) ?? 1) - 1,
      );
      if (nextCount === 0) {
        gestureLockCounts.delete(navigation);
        navigation.setOptions({ gestureEnabled: true });
      } else {
        gestureLockCounts.set(navigation, nextCount);
      }
    };
  }, [disabled, navigation]);
};

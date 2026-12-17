import React, { useCallback, useLayoutEffect, useMemo, useRef } from 'react';
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { BottomTabBarProps } from 'expo-router/js-tabs';
import {
  TAB_BG_GRADIENT_COLORS,
  TAB_BG_GRADIENT_LOCATIONS,
  TAB_CONFIG_BY_PATH,
} from '@layouts/bottomTab/constants';
import { px } from '@utils/responsive';
import { styles } from './styles';
import { TabItem } from './TabItem';
import { LinearGradient } from 'expo-linear-gradient';

const getNormalizedPath = (routeName: string) =>
  routeName === 'index' ? '/' : `/${routeName.replace(/\/index$/, '')}`;

const BottomTab = ({
  state,
  descriptors,
  emitter,
  navigateToTab,
}: BottomTabBarProps) => {
  const insets = useSafeAreaInsets();
  const currentRoute = state.routes[state.index];
  const { options } = descriptors[currentRoute.key];
  const navRef = useRef({ emitter, navigateToTab });

  useLayoutEffect(() => {
    navRef.current = { emitter, navigateToTab };
  });

  // 모든 TabItem이 동일한 콜백 참조를 공유하도록 고정하여 React.memo 유지
  const handleTabPress = useCallback((routeKey: string, isFocused: boolean) => {
    const event = navRef.current.emitter.emit({
      type: 'tabPress',
      target: routeKey,
      canPreventDefault: true,
    });

    if (!isFocused && !event.defaultPrevented) {
      navRef.current.navigateToTab(routeKey);
    }
  }, []);

  const containerStyle = useMemo(
    () => [
      styles.bottomTabContainer,
      { paddingBottom: Math.max(insets.bottom, px(12)) },
    ],
    [insets.bottom],
  );

  const tabBarStyle = options.tabBarStyle as any;
  if (tabBarStyle?.display === 'none') {
    return null;
  }

  return (
    <LinearGradient
      colors={TAB_BG_GRADIENT_COLORS}
      locations={TAB_BG_GRADIENT_LOCATIONS}
      style={containerStyle}
      pointerEvents="box-none"
    >
      <View style={styles.bottomTabList}>
        {state.routes.map((route, index) => {
          const config = TAB_CONFIG_BY_PATH[getNormalizedPath(route.name)];
          if (!config) return null;

          return (
            <TabItem
              key={route.key}
              tabKey={config.key}
              routeKey={route.key}
              label={config.label}
              isActive={state.index === index}
              onPress={handleTabPress}
              size={config.size}
            />
          );
        })}
      </View>
    </LinearGradient>
  );
};

export default BottomTab;

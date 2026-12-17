import React, { useCallback } from 'react';
import { TouchableOpacity } from 'react-native';
import { BaseText } from '@components/common/BaseText';
import { styles } from './styles';
import { TabItemProps } from './types';
import { TabIcon } from './TabIcon';

export const TabItem = React.memo(
  ({ tabKey, routeKey, label, isActive, onPress, size }: TabItemProps) => {
    const handlePress = useCallback(() => {
      onPress(routeKey, isActive);
    }, [onPress, routeKey, isActive]);

    return (
      <TouchableOpacity
        style={styles.tabItem}
        onPress={handlePress}
        accessible={true}
        accessibilityLabel={`${label} 탭`}
        accessibilityRole="tab"
        accessibilityState={{ selected: isActive }}
      >
        <TabIcon tabKey={tabKey} isActive={isActive} size={size} />
        <BaseText
          fontFamily="Jalnan2"
          weight="regular"
          size={10}
          style={[styles.label, isActive && styles.activeLabel]}
        >
          {label}
        </BaseText>
      </TouchableOpacity>
    );
  },
);

TabItem.displayName = 'TabItem';

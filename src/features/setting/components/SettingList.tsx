import React from 'react';
import { View } from 'react-native';
import { ISettingListType } from '@features/setting/types/setting_type';
import { styles } from '@features/setting/styles/SettingList';
import { useSetting } from '@features/setting/hooks/use_setting';
import SettingItem from '@features/setting/components/SettingItem';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { bottomTabSize } from '@constants/size';
import { px } from '@utils/responsive';
import { GlobalNativeAd } from '@features/ads/components/GlobalNativeAd';

// 설정 항목 상태 변경이 하단 GlobalNativeAd 리렌더로 전파되지 않도록 격리
const SettingMenuItems = () => {
  const { settingList, handleSettingClick } = useSetting();

  return (
    <View>
      {settingList.map((list: ISettingListType) => (
        <SettingItem
          key={list.id + list.title}
          item={list}
          onPress={handleSettingClick}
        />
      ))}
    </View>
  );
};

// 설정 항목 리스트 컴포넌트
const SettingList = () => {
  const insets = useSafeAreaInsets();

  return (
    <View
      style={[
        styles.settingList,
        { paddingBottom: insets.bottom + bottomTabSize.height + px(8) },
      ]}
    >
      <SettingMenuItems />
      <GlobalNativeAd useFocusLifecycle={true} />
    </View>
  );
};

export default SettingList;

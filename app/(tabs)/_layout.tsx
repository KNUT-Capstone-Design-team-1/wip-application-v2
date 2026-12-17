import { Tabs, BottomTabBarProps } from 'expo-router/js-tabs';
import BottomTab from '@layouts/bottomTab/BottomTab';
import Header from '@layouts/header/Header';
import SubHeader from '@layouts/header/SubHeader';

const renderTabBar = (props: BottomTabBarProps) => <BottomTab {...props} />;
const renderMainHeader = () => <Header />;
const renderSubHeader = () => <SubHeader />;

export default function TabsLayout() {
  return (
    <Tabs
      tabBar={renderTabBar}
      screenOptions={{ headerShown: true, header: renderSubHeader }}
      activityEnabled
    >
      <Tabs.Screen
        name="index"
        options={{ title: '홈', header: renderMainHeader }}
      />
      <Tabs.Screen
        name="nearby-pharmacy/index"
        options={{ title: '주변약국' }}
        activityEnabled={false}
      />
      <Tabs.Screen name="pill-save/index" options={{ title: '보관함' }} />
      <Tabs.Screen name="setting/index" options={{ title: '설정' }} />
    </Tabs>
  );
}

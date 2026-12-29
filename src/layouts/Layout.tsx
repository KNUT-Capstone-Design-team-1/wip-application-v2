import { useMemo } from 'react';
import { Platform } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Stack } from 'expo-router';
import SearchHeader from './header/SearchHeader';
import SubHeader from './header/SubHeader';

const renderSubHeader = () => <SubHeader />;
const renderSearchHeader = () => <SearchHeader />;

const Layout = () => {
  const insets = useSafeAreaInsets();

  const screenOptions = useMemo(
    () => ({
      headerShown: true,
      header: renderSubHeader,
      contentStyle: { backgroundColor: '#fff', paddingTop: insets.top },
    }),
    [insets.top],
  );

  return (
    <Stack screenOptions={screenOptions}>
      <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
      <Stack.Screen
        name="camera/index"
        options={{
          headerShown: false,
          contentStyle: { paddingTop: 0 },
          // Android SurfaceView(performance)의 slide_from_bottom 잔상 방지를 위해 Android만 fade 적용
          animation: Platform.OS === 'android' ? 'fade' : 'slide_from_bottom',
          // 풀스크린 카메라 핀치 줌·촬영 제스처와 iOS 가로 스와이프 뒤로가기 충돌 방지
          gestureEnabled: false,
        }}
      />
      <Stack.Screen
        name="pill-image-search/index"
        options={{
          // iOS 26+ 전체화면 스와이프 뒤로가기가 프리뷰 카드 좌우 스와이프를 가로채는 충돌 방지 (좌측 엣지 뒤로가기는 유지)
          fullScreenGestureEnabled: false,
        }}
      />
      <Stack.Screen
        name="nearby-pharmacy-inquiry/index"
        options={{
          // 지도(MKMapView) 가로 패닝과 iOS 뒤로가기 제스처 충돌 방지
          gestureEnabled: false,
        }}
      />
      <Stack.Screen
        name="unified-search/index"
        options={{
          headerShown: true,
          header: () => <SearchHeader autoFocus={true} />,
          animation: 'none',
        }}
      />
      <Stack.Screen
        name="pill-search-result-list/index"
        options={{
          headerShown: true,
          header: renderSearchHeader,
        }}
      />
      <Stack.Screen
        name="functional-food-search/index"
        options={{
          headerShown: false,
        }}
      />
    </Stack>
  );
};

export default Layout;

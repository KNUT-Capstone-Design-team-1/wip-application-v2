import { useMemo } from 'react';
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
      headerShow: true,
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
          animation: 'slide_from_bottom',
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

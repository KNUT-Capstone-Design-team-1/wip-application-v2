import React, { useEffect } from 'react';
import { View } from 'react-native';
import { styles } from '../styles/HomeScreen';
import MenuList from '../components/organisms/MenuList';
import TakeGuide from '../components/organisms/TakeGuide';
import { useAppTrackStore } from '@store/app_track_store';

let hasTrackedAppLaunch = false;

const HomeScreen: React.FC = () => {
  useEffect(() => {
    if (hasTrackedAppLaunch) return;
    hasTrackedAppLaunch = true;
    useAppTrackStore.getState().increaseAppLaunchCount();
  }, []);

  return (
    <View style={styles.container}>
      <MenuList />
      <TakeGuide />
    </View>
  );
};

export default HomeScreen;

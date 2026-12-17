import AsyncStorage from '@react-native-async-storage/async-storage';
import type { StorageAdapter } from '@features/guide';

// 12개 화면 포커스마다 반복되는 AsyncStorage I/O를 막기 위한 프로세스 단위 인메모리 캐시
const guideSeenMemoryCache = new Map<string, string | null>();

export const clearGuideStorageCache = () => {
  guideSeenMemoryCache.clear();
};

// 스포트라이트 가이드의 'once' 노출 기록을 AsyncStorage 에 영구 저장하는 어댑터
export const guideStorage: StorageAdapter = {
  getItem: async (key) => {
    if (guideSeenMemoryCache.has(key)) {
      return guideSeenMemoryCache.get(key) ?? null;
    }
    const value = await AsyncStorage.getItem(key);
    guideSeenMemoryCache.set(key, value);
    return value;
  },
  setItem: async (key, value) => {
    guideSeenMemoryCache.set(key, value);
    try {
      await AsyncStorage.setItem(key, value);
    } catch (error) {
      guideSeenMemoryCache.delete(key);
      throw error;
    }
  },
};

import AsyncStorage from '@react-native-async-storage/async-storage';
import { getBaseTextStyle } from '../src/components/common/BaseText';
import {
  clearGuideStorageCache,
  guideStorage,
} from '../src/utils/guide_storage';
import { buildSpotlightOverlayPath } from '../src/features/guide/utils/guide_spotlight_path';

jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual(
    '@react-native-async-storage/async-storage/jest/async-storage-mock',
  ),
);

describe('T-12 G-11: BaseText 스타일 캐싱', () => {
  it('동일한 폰트·두께·크기 조합에 대해 같은 스타일 객체 참조를 재사용한다', () => {
    const first = getBaseTextStyle('Pretendard', 'bold', 16, 1);
    const second = getBaseTextStyle('Pretendard', 'bold', 16, 1);
    const different = getBaseTextStyle('Pretendard', 'medium', 16, 1);

    expect(first).toBe(second);
    expect(first).not.toBe(different);
    expect(first.fontWeight).toBe('700');
    expect(first.includeFontPadding).toBe(false);
  });
});

describe('T-12 G-11: guideStorage 인메모리 캐시', () => {
  beforeEach(async () => {
    clearGuideStorageCache();
    await AsyncStorage.clear();
    jest.clearAllMocks();
  });

  it('동일 키 반복 조회 시 첫 1회만 AsyncStorage.getItem을 호출한다', async () => {
    await AsyncStorage.setItem('guide:seen:home', '1');
    const getSpy = jest.spyOn(AsyncStorage, 'getItem');

    expect(await guideStorage.getItem('guide:seen:home')).toBe('1');
    expect(await guideStorage.getItem('guide:seen:home')).toBe('1');
    expect(await guideStorage.getItem('guide:seen:home')).toBe('1');

    expect(getSpy).toHaveBeenCalledTimes(1);
    getSpy.mockRestore();
  });

  it('setItem 직후 getItem은 디스크 I/O 없이 메모리 캐시에서 즉시 반환한다', async () => {
    const getSpy = jest.spyOn(AsyncStorage, 'getItem');

    await guideStorage.setItem('guide:seen:pill_save', '2');
    expect(await guideStorage.getItem('guide:seen:pill_save')).toBe('2');

    expect(getSpy).not.toHaveBeenCalled();
    getSpy.mockRestore();
  });
});

describe('T-12 G-11: GuideOverlay evenodd SVG 경로 생성 (Mask 제거)', () => {
  it('cutout이 없으면 전체 화면 딤 사각형 경로만 반환한다', () => {
    const path = buildSpotlightOverlayPath({
      windowWidth: 360,
      windowHeight: 800,
      hasCutout: false,
      isCircle: false,
      circleCenter: { x: 0, y: 0 },
      circleRadius: 0,
      cutout: { x: 0, y: 0, width: 0, height: 0 },
      borderRadius: 12,
    });

    expect(path).toBe('M 0 0 H 360 V 800 H 0 Z');
  });

  it('원형 스포트라이트 시 두 개의 반원 아크 서브패스를 포함한다', () => {
    const path = buildSpotlightOverlayPath({
      windowWidth: 360,
      windowHeight: 800,
      hasCutout: true,
      isCircle: true,
      circleCenter: { x: 180, y: 200 },
      circleRadius: 40,
      cutout: { x: 140, y: 160, width: 80, height: 80 },
      borderRadius: 12,
    });

    expect(path).toContain('M 0 0 H 360 V 800 H 0 Z');
    expect(path).toContain(
      'M 140 200 a 40 40 0 1 0 80 0 a 40 40 0 1 0 -80 0 Z',
    );
  });

  it('둥근 사각형 스포트라이트 시 borderRadius를 반폭/반높이로 클램핑해 서브패스를 생성한다', () => {
    const path = buildSpotlightOverlayPath({
      windowWidth: 360,
      windowHeight: 800,
      hasCutout: true,
      isCircle: false,
      circleCenter: { x: 0, y: 0 },
      circleRadius: 0,
      cutout: { x: 20, y: 100, width: 100, height: 20 },
      borderRadius: 16,
    });

    // height=20 이므로 radius는 10으로 클램핑되어야 한다.
    expect(path).toContain('M 30 100 h 80 a 10 10 0 0 1 10 10');
  });
});

import { fontPx } from '@utils/responsive';
import { TabConfig } from './types';

export const ICON_SIZE = fontPx(24);
export const GRADIENT_COLORS = ['#137DFF', '#32D2FF'] as const;
export const ACTIVE_COLOR = '#32D2FF';
export const INACTIVE_ICON_COLOR = '#FFFFFF';

export const TAB_BG_GRADIENT_COLORS = [
  'rgba(255,255,255,0)',
  'rgba(255,255,255,0.3)',
  'rgba(255,255,255,1)',
] as const;
export const TAB_BG_GRADIENT_LOCATIONS = [0, 0.4, 1] as const;

export const TAB_CONFIGS: TabConfig[] = [
  {
    key: 'home',
    label: '홈',
    path: '/',
    size: ICON_SIZE,
  },
  {
    key: 'setting',
    label: '설정',
    path: '/setting',
    size: ICON_SIZE,
  },
  {
    key: 'nearby-pharmacy',
    label: '주변약국',
    path: '/nearby-pharmacy',
    size: ICON_SIZE,
  },
  {
    key: 'pill-save',
    label: '보관함',
    path: '/pill-save',
    size: ICON_SIZE,
  },
];

export const TAB_CONFIG_BY_PATH: Record<string, TabConfig> = Object.fromEntries(
  TAB_CONFIGS.map((config) => [config.path, config]),
);

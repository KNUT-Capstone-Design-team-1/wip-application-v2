import React from 'react';
import Svg, {
  Defs,
  LinearGradient,
  Stop,
  Path,
  Circle,
} from 'react-native-svg';
import { GRADIENT_COLORS, INACTIVE_ICON_COLOR } from './constants';
import { TabKey } from './types';

interface TabIconProps {
  tabKey: TabKey;
  isActive: boolean;
  size: number;
}

const FILL_PATHS: Record<
  Exclude<TabKey, 'setting'>,
  { d: string; fillRule?: 'evenodd' | 'nonzero' }
> = {
  home: {
    d: 'M11.35 2.75 Q12 2.2 12.65 2.75 L20.85 9.45 Q21.5 9.98 21.5 10.8 V20.5 Q21.5 21.5 20.5 21.5 H14.5 V15.5 Q14.5 14.5 13.5 14.5 H10.5 Q9.5 14.5 9.5 15.5 V21.5 H3.5 Q2.5 21.5 2.5 20.5 V10.8 Q2.5 9.98 3.15 9.45 Z',
  },
  'nearby-pharmacy': {
    fillRule: 'evenodd',
    d: 'M12 2 C7.86 2 4.5 5.36 4.5 9.5 C4.5 14.75 11.2 21.25 11.49 21.52 C11.78 21.79 12.22 21.79 12.51 21.52 C12.8 21.25 19.5 14.75 19.5 9.5 C19.5 5.36 16.14 2 12 2 Z M12 6.2 A3.3 3.3 0 0 1 12 12.8 A3.3 3.3 0 0 1 12 6.2 Z',
  },
  'pill-save': {
    fillRule: 'evenodd',
    d: 'M14.2 2.5 H19.7 Q21.5 2.5 21.5 4.3 V9.8 Q21.5 10.5 21 11 L11.5 20.5 Q10.5 21.5 9.5 20.5 L3.5 14.5 Q2.5 13.5 3.5 12.5 L13 3 Q13.5 2.5 14.2 2.5 Z M17.5 4.9 A1.6 1.6 0 0 0 17.5 8.1 A1.6 1.6 0 0 0 17.5 4.9 Z',
  },
};

const SETTINGS_PATH =
  'M9.671 4.136a2.34 2.34 0 0 1 4.659 0 2.34 2.34 0 0 0 3.319 1.915 2.34 2.34 0 0 1 2.33 4.033 2.34 2.34 0 0 0 0 3.831 2.34 2.34 0 0 1-2.33 4.033 2.34 2.34 0 0 0-3.319 1.915 2.34 2.34 0 0 1-4.659 0 2.34 2.34 0 0 0-3.32-1.915 2.34 2.34 0 0 1-2.33-4.033 2.34 2.34 0 0 0 0-3.831A2.34 2.34 0 0 1 6.35 6.051a2.34 2.34 0 0 0 3.319-1.915';

export const TabIcon = React.memo(
  ({ tabKey, isActive, size }: TabIconProps) => {
    // 탭별 고유 ID로 Android/iOS SVG Defs 참조 충돌 방지
    const gradId = `bottom-tab-grad-${tabKey}`;
    const paint = isActive ? `url(#${gradId})` : INACTIVE_ICON_COLOR;

    return (
      <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
        {isActive && (
          <Defs>
            {/* userSpaceOnUse로 설정 아이콘의 Path와 Circle이 하나의 대각선 그라데이션을 공유 */}
            <LinearGradient
              id={gradId}
              gradientUnits="userSpaceOnUse"
              x1="0"
              y1="0"
              x2="24"
              y2="24"
            >
              <Stop offset="0%" stopColor={GRADIENT_COLORS[0]} />
              <Stop offset="100%" stopColor={GRADIENT_COLORS[1]} />
            </LinearGradient>
          </Defs>
        )}

        {tabKey === 'setting' ? (
          <>
            <Path
              d={SETTINGS_PATH}
              stroke={paint}
              strokeWidth={2}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <Circle
              cx="12"
              cy="12"
              r="3"
              stroke={paint}
              strokeWidth={2}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </>
        ) : (
          <Path
            d={FILL_PATHS[tabKey].d}
            fillRule={FILL_PATHS[tabKey].fillRule}
            fill={paint}
          />
        )}
      </Svg>
    );
  },
);

TabIcon.displayName = 'TabIcon';

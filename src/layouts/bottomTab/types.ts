export type TabKey = 'home' | 'nearby-pharmacy' | 'pill-save' | 'setting';

export interface TabItemProps {
  tabKey: TabKey;
  routeKey: string;
  label: string;
  isActive: boolean;
  onPress: (routeKey: string, isFocused: boolean) => void;
  size: number;
}

export interface TabConfig {
  key: TabKey;
  label: string;
  path: string;
  size: number;
}

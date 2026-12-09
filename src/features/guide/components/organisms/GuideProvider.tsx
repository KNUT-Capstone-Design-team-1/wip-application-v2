import React, { useMemo, useState } from 'react';
import type {
  StorageAdapter,
  GuideTheme,
  GuideLabels,
  TooltipMode,
  EnterAnimation,
  GuideChildren,
} from '@features/guide/types/guide_type';
import {
  resolveTheme,
  resolveLabels,
} from '@features/guide/constants/guide_defaults';
import {
  GuideContext,
  GuideContextValue,
} from '@features/guide/hooks/use_guide_context';

export interface GuideProviderProps {
  children: GuideChildren;
  /**
   * `visibility: 'once'` 기록 저장소.
   * 미지정 시 인메모리 저장소(앱 재시작 시 초기화) — 보통 개발용.
   * 실 운영은 `@utils/guide_storage` 의 AsyncStorage 어댑터.
   */
  storage?: StorageAdapter;
  /** 색상/스페이싱 커스터마이즈. 미지정 필드는 `DEFAULT_THEME` 와 머지 */
  theme?: GuideTheme;
  /** 버튼/링크 라벨. 미지정 필드는 한국어 기본값과 머지 */
  labels?: GuideLabels;
  /** 투어 쪽에서 개별 지정 안 했을 때 사용할 기본 말풍선 모드. 기본 `'button'` */
  tooltipMode?: TooltipMode;
  /** 투어 쪽에서 개별 지정 안 했을 때 사용할 기본 등장 애니메이션. 기본 `'fade'` */
  animation?: EnterAnimation;
}

// storage 미주입 시의 폴백 — 세션 메모리에만 보관.
// 실 사용에선 거의 쓰이지 않지만, Provider 가 nullable storage 를 다루지 않도록
// 생성 시점에 어댑터로 정규화한다.
function createMemoryStorage(): StorageAdapter {
  const memory = new Map<string, string>();
  return {
    getItem: (key) => memory.get(key) ?? null,
    setItem: (key, value) => {
      memory.set(key, value);
    },
  };
}

/**
 * 가이드 설정(테마/라벨/저장소/기본값)을 주입하는 Provider.
 * 화면 루트에 두고 내부에 <GuideOverlay /> 를 1회 렌더하세요.
 */
export const GuideProvider: React.FC<GuideProviderProps> = ({
  children,
  storage,
  theme,
  labels,
  tooltipMode = 'button',
  animation = 'fade',
}) => {
  // storage 미주입 시 다른 prop 변경으로 인메모리 기록이 초기화되지 않도록 마운트 시 1회 생성
  const [fallbackStorage] = useState(createMemoryStorage);

  // theme/labels 는 객체 리터럴로 들어올 수 있어 직렬화 문자열을 기준으로 메모
  const serializedTheme = JSON.stringify(theme);
  const serializedLabels = JSON.stringify(labels);

  const resolvedTheme = useMemo(
    () =>
      resolveTheme(
        serializedTheme
          ? (JSON.parse(serializedTheme) as GuideTheme)
          : undefined,
      ),
    [serializedTheme],
  );

  const resolvedLabels = useMemo(
    () =>
      resolveLabels(
        serializedLabels
          ? (JSON.parse(serializedLabels) as GuideLabels)
          : undefined,
      ),
    [serializedLabels],
  );

  const value = useMemo<GuideContextValue>(
    () => ({
      storage: storage ?? fallbackStorage,
      theme: resolvedTheme,
      labels: resolvedLabels,
      defaults: { tooltipMode, animation },
    }),
    [
      storage,
      fallbackStorage,
      resolvedTheme,
      resolvedLabels,
      tooltipMode,
      animation,
    ],
  );

  return (
    <GuideContext.Provider value={value}>{children}</GuideContext.Provider>
  );
};

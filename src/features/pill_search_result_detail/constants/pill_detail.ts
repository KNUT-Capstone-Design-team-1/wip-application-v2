import { px } from '@utils/responsive';

export const DETAIL_REVIEW_STAY_MS = 3000;
export const EXTERNAL_LINK_OPEN_DELAY_MS = 800;
export const SKELETON_FADE_DURATION_MS = 800;
export const SKELETON_MIN_OPACITY = 0.3;

export const PILL_DETAIL_ACTION_COLOR = '#32D2FF';
export const PILL_DETAIL_ACTION_GAP = px(12);
export const PILL_DETAIL_HEADER_MIN_HEIGHT = px(44);
// 인접 재고 문의 버튼(hitSlop.right=6)과 겹치지 않으면서 44x44pt 이상 터치 영역 확보
export const PILL_DETAIL_BOOKMARK_HIT_SLOP = {
  top: px(10),
  bottom: px(10),
  left: px(6),
  right: px(14),
} as const;

export const CLASSIFICATION_CACHE_LIMIT = 200;
export const REMOTE_DETAIL_CACHE_TTL_MS = 5 * 60 * 1000;
export const REMOTE_DETAIL_CACHE_LIMIT = 20;

export const KEYWORD_SCROLL_TOP_INSET = 24;

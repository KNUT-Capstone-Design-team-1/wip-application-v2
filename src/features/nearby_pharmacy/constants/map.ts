import markerUnselected from '@assets/images/map/marker_unselected.png';
import markerSelected from '@assets/images/map/marker_selected.png';
import { px } from '@utils/responsive';

// 기본 지도 중심 좌표 (서울시청 기준)
export const DEFAULT_MAP_LATITUDE = 37.5665;
export const DEFAULT_MAP_LONGITUDE = 126.978;

// 지도 줌 레벨별 델타 (기본 / 상세 / 대체)
export const DEFAULT_LATITUDE_DELTA = 0.01;
export const DEFAULT_LONGITUDE_DELTA = 0.01;
export const DETAIL_LATITUDE_DELTA = 0.0025;
export const DETAIL_LONGITUDE_DELTA = 0.0025;
export const FALLBACK_LATITUDE_DELTA = 0.05;
export const FALLBACK_LONGITUDE_DELTA = 0.05;

// 지도 카메라 이동 애니메이션 지속 시간 (ms)
export const MAP_CAMERA_ANIMATE_DURATION_MS = 300;
// 클러스터 마커 중앙 이동 시 목록 절반 높이 환산 오프셋 상한 비율
export const CLUSTER_PRESS_MAX_LAT_OFFSET_RATIO = 0.35;

// 클러스터링 설정 (반경 px, 최대 줌 레벨, 최소 포인트 수, 잎 노드 제한)
export const CLUSTER_RADIUS_PX = 60;
export const CLUSTER_MAX_ZOOM = 18;
export const CLUSTER_MIN_POINTS = 2;
export const CLUSTER_LEAF_LIMIT = 100;

// 마커 비주얼 및 앵커 설정
export const MARKER_CLUSTER_SIZE = Math.round(px(32));
// iOS 자식 Image 마커 기준 크기 (@1x pt: marker_unselected 40x40[26x26 원형 + 투명 여백 7pt], marker_selected 38x48)
export const MARKER_UNSELECTED_SIZE = { width: 40, height: 40 } as const;
export const MARKER_SELECTED_SIZE = { width: 38, height: 48 } as const;
export const MARKER_ANCHOR_UNSELECTED = { x: 0.5, y: 0.5 } as const;
export const MARKER_ANCHOR_SELECTED = { x: 0.5, y: 1 } as const;
export const MARKER_CENTER_OFFSET = { x: 0, y: 0 } as const;
// Apple Maps는 anchor 미지원 → 선택 핀 하단 끝을 좌표에 맞추기 위한 오프셋
export const MARKER_SELECTED_IOS_CENTER_OFFSET = {
  x: 0,
  y: -MARKER_SELECTED_SIZE.height / 2,
} as const;
export const MARKER_Z_INDEX_SELECTED = 999;
export const MARKER_Z_INDEX_CLUSTER = 10;
export const MARKER_Z_INDEX_UNSELECTED = 1;
export const MARKER_TRACKS_CHANGES_TIMEOUT_MS = 250;

// MapView 카메라 줌 범위 상수 (매 렌더 객체 재생성 방지)
export const MAP_CAMERA_ZOOM_RANGE = {
  minCenterCoordinateDistance: 500,
  maxCenterCoordinateDistance: 2000000,
  animated: true,
} as const;

// onRegionChangeComplete 미세 변동 무시 임계값
export const REGION_CHANGE_COORD_EPSILON = 0.00005;
export const REGION_CHANGE_DELTA_RATIO_EPSILON = 0.01;

// 마커 이미지 에셋
export const MARKER_UNSELECTED_IMAGE = markerUnselected;
export const MARKER_SELECTED_IMAGE = markerSelected;

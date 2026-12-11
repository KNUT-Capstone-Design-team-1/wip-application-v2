import { create } from 'zustand';

export type ImageSide = 'front' | 'back';

export interface PillImages {
  front: string | null;
  back: string | null;
}

interface PillImageState {
  // 이미지 URI
  pillImages: PillImages;
  // 검색 중 상태
  isSearching: boolean;
  // 카메라 촬영 대상 방향
  direction: ImageSide;
  // 메인 화면 프리뷰가 현재 표시 중인 면
  activeSide: ImageSide;
  // 전체화면 확대 상세 뷰어 열림 대상
  detailViewerSide: ImageSide | null;
  // 카메라 권한 거부시 표시되는 modal
  showPermissionAlert: boolean;

  // 이미지 선택
  setFrontImage: (uri: string) => void;
  setBackImage: (uri: string) => void;
  setPillImages: (images: PillImages) => void;

  // UI 상태 변경
  setIsSearching: (isSearching: boolean) => void;
  setDirection: (direction: ImageSide) => void;
  setActiveSide: (side: ImageSide) => void;
  setDetailViewerSide: (side: ImageSide | null) => void;

  // 카메라 권한 관련
  setShowPermissionAlert: (showPermissionAlert: boolean) => void;

  // 이미지 삭제
  removeFrontImage: () => void;
  removeBackImage: () => void;

  // 전체 초기화
  resetPillImages: () => void;
}

/**
 * 알약 이미지 검색 상태 관리를 위한 Dumb Store
 * - 순수 state 및 정규화 setter만 관리합니다.
 */
export const usePillImageStore = create<PillImageState>((set) => ({
  pillImages: {
    front: null,
    back: null,
  },
  isSearching: false,
  direction: 'front',
  activeSide: 'front',
  detailViewerSide: null,
  showPermissionAlert: false,

  setFrontImage: (uri: string) =>
    set((state) => ({
      pillImages: { ...state.pillImages, front: uri },
    })),

  setBackImage: (uri: string) =>
    set((state) => ({
      pillImages: { ...state.pillImages, back: uri },
    })),

  setPillImages: (images: PillImages) =>
    set({
      pillImages: images,
    }),

  setIsSearching: (isSearching: boolean) => set({ isSearching }),

  setDirection: (direction: ImageSide) => set({ direction }),

  setActiveSide: (activeSide: ImageSide) => set({ activeSide }),

  setDetailViewerSide: (detailViewerSide: ImageSide | null) =>
    set({ detailViewerSide }),

  setShowPermissionAlert: (showPermissionAlert: boolean) =>
    set({ showPermissionAlert }),

  removeFrontImage: () =>
    set((state) => {
      const promotedFront = state.pillImages.back;
      if (promotedFront) {
        return {
          pillImages: { front: promotedFront, back: null },
          activeSide: 'front',
          direction: 'back',
          detailViewerSide: null,
        };
      }
      return {
        pillImages: { front: null, back: null },
        activeSide: 'front',
        direction: 'front',
        detailViewerSide: null,
      };
    }),

  removeBackImage: () =>
    set((state) => ({
      pillImages: { front: state.pillImages.front, back: null },
      activeSide: 'front',
      direction: state.pillImages.front ? 'back' : 'front',
      detailViewerSide: null,
    })),

  resetPillImages: () =>
    set({
      pillImages: { front: null, back: null },
      isSearching: false,
      direction: 'front',
      activeSide: 'front',
      detailViewerSide: null,
    }),
}));

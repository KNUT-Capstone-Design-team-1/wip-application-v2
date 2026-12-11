import { create } from 'zustand';
import type { ImageSide } from './pill_image_store';

interface ImageSourceBottomSheetState {
  isSheetOpen: boolean;
  targetSide: ImageSide;
  openSheet: (targetSide: ImageSide) => void;
  closeSheet: () => void;
}

/**
 * 이미지 소스 선택(촬영/앨범/파일) BottomSheet 상태 스토어
 */
export const useImageSourceBottomSheetStore =
  create<ImageSourceBottomSheetState>((set) => ({
    isSheetOpen: false,
    targetSide: 'front',
    openSheet: (targetSide: ImageSide) =>
      set({ isSheetOpen: true, targetSide }),
    closeSheet: () => set({ isSheetOpen: false }),
  }));

import { create } from 'zustand';
import type { ImageSide } from './pill_image_store';

export interface CropQueueItem {
  uri: string;
  side: ImageSide;
  width?: number;
  height?: number;
}

interface ImageCropModalState {
  isOpen: boolean;
  items: CropQueueItem[];
  currentIndex: number;
  openCropQueue: (items: CropQueueItem[]) => void;
  advanceCropQueue: () => void;
  closeCropModal: () => void;
}

/**
 * 앨범/파일 선택 직후 1~2장의 이미지를 순차 크롭하기 위한 모달 큐 Store
 */
export const useImageCropModalStore = create<ImageCropModalState>((set) => ({
  isOpen: false,
  items: [],
  currentIndex: 0,

  openCropQueue: (items: CropQueueItem[]) => {
    if (!items || items.length === 0) return;
    set({
      isOpen: true,
      items,
      currentIndex: 0,
    });
  },

  advanceCropQueue: () =>
    set((state) => {
      const nextIndex = state.currentIndex + 1;
      if (nextIndex < state.items.length) {
        return { currentIndex: nextIndex };
      }
      return {
        isOpen: false,
        items: [],
        currentIndex: 0,
      };
    }),

  closeCropModal: () =>
    set({
      isOpen: false,
      items: [],
      currentIndex: 0,
    }),
}));

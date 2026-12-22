/// <reference types="jest" />
import { useImageCropModalStore } from '../src/features/pill_image_search/store/image_crop_modal_store';

describe('useImageCropModalStore', () => {
  beforeEach(() => {
    useImageCropModalStore.getState().closeCropModal();
  });

  it('opens a single-item queue and closes cleanly after advanceCropQueue', () => {
    useImageCropModalStore
      .getState()
      .openCropQueue([{ uri: 'file://a.jpg', side: 'front' }]);

    expect(useImageCropModalStore.getState()).toMatchObject({
      isOpen: true,
      currentIndex: 0,
    });
    expect(useImageCropModalStore.getState().items).toHaveLength(1);

    useImageCropModalStore.getState().advanceCropQueue();
    expect(useImageCropModalStore.getState()).toMatchObject({
      isOpen: false,
      currentIndex: 0,
      items: [],
    });
  });

  it('advances sequentially across a two-item queue and resets on closeCropModal', () => {
    useImageCropModalStore.getState().openCropQueue([
      { uri: 'file://front.jpg', side: 'front', width: 3024, height: 4032 },
      { uri: 'file://back.jpg', side: 'back', width: 3024, height: 4032 },
    ]);

    expect(useImageCropModalStore.getState().currentIndex).toBe(0);

    useImageCropModalStore.getState().advanceCropQueue();
    expect(useImageCropModalStore.getState()).toMatchObject({
      isOpen: true,
      currentIndex: 1,
    });

    useImageCropModalStore.getState().advanceCropQueue();
    expect(useImageCropModalStore.getState()).toMatchObject({
      isOpen: false,
      currentIndex: 0,
      items: [],
    });

    useImageCropModalStore
      .getState()
      .openCropQueue([{ uri: 'file://x.jpg', side: 'front' }]);
    useImageCropModalStore.getState().closeCropModal();
    expect(useImageCropModalStore.getState()).toMatchObject({
      isOpen: false,
      currentIndex: 0,
      items: [],
    });
  });
});

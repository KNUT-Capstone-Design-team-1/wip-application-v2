import { usePillImageStore } from '../src/features/pill_image_search/store/pill_image_store';

describe('pill_image_store', () => {
  beforeEach(() => {
    usePillImageStore.getState().resetPillImages();
  });

  it('promotes back image to front and resets activeSide/detailViewerSide when front is removed with two images', () => {
    const store = usePillImageStore.getState();
    store.setPillImages({ front: 'file://front.jpg', back: 'file://back.jpg' });
    store.setActiveSide('back');
    store.setDetailViewerSide('back');

    usePillImageStore.getState().removeFrontImage();

    const next = usePillImageStore.getState();
    expect(next.pillImages).toEqual({ front: 'file://back.jpg', back: null });
    expect(next.activeSide).toBe('front');
    expect(next.direction).toBe('back');
    expect(next.detailViewerSide).toBeNull();
  });

  it('clears all slots when front is removed with only one image', () => {
    usePillImageStore.getState().setFrontImage('file://front.jpg');
    usePillImageStore.getState().setDetailViewerSide('front');
    usePillImageStore.getState().removeFrontImage();

    const next = usePillImageStore.getState();
    expect(next.pillImages).toEqual({ front: null, back: null });
    expect(next.activeSide).toBe('front');
    expect(next.direction).toBe('front');
    expect(next.detailViewerSide).toBeNull();
  });

  it('keeps front and moves activeSide to front when back is removed', () => {
    usePillImageStore.getState().setPillImages({
      front: 'file://front.jpg',
      back: 'file://back.jpg',
    });
    usePillImageStore.getState().setActiveSide('back');
    usePillImageStore.getState().setDetailViewerSide('back');
    usePillImageStore.getState().removeBackImage();

    const next = usePillImageStore.getState();
    expect(next.pillImages).toEqual({ front: 'file://front.jpg', back: null });
    expect(next.activeSide).toBe('front');
    expect(next.direction).toBe('back');
    expect(next.detailViewerSide).toBeNull();
  });

  it('resets activeSide and detailViewerSide on resetPillImages', () => {
    const store = usePillImageStore.getState();
    store.setPillImages({ front: 'file://front.jpg', back: 'file://back.jpg' });
    store.setActiveSide('back');
    store.setDetailViewerSide('back');
    store.setDirection('back');

    usePillImageStore.getState().resetPillImages();

    const next = usePillImageStore.getState();
    expect(next.pillImages).toEqual({ front: null, back: null });
    expect(next.activeSide).toBe('front');
    expect(next.direction).toBe('front');
    expect(next.detailViewerSide).toBeNull();
    expect(next.isSearching).toBe(false);
  });
});

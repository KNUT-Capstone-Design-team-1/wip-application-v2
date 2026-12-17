// result list image cache
const loadedImageSeqs = new Set<string>();
const MAX_TRACKED_LOADED_IMAGES = 1000;

export const isImageSeqLoaded = (itemSeq: string) =>
  loadedImageSeqs.has(itemSeq);

export const addImageSeqLoaded = (itemSeq: string) => {
  if (loadedImageSeqs.size >= MAX_TRACKED_LOADED_IMAGES) {
    loadedImageSeqs.clear();
  }
  loadedImageSeqs.add(itemSeq);
};

export const clearLoadedImageSeqs = () => {
  loadedImageSeqs.clear();
};

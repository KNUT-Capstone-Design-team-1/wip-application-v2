import { useCallback } from 'react';
import { useRouter } from 'expo-router';
import { useCameraPermission } from 'react-native-vision-camera';
import { usePillImageStore, type ImageSide } from '../store/pill_image_store';
import {
  useImageCropModalStore,
  type CropQueueItem,
} from '../store/image_crop_modal_store';
import { useSearchResultListStore } from '@features/pill_search_result_list/store/search_result_list_store';
import logger from '@utils/logger';
import { useInterstitialAd } from '@features/ads/hooks/useInterstitialAd';
import { useAppTrackStore } from '@store/app_track_store';
import { useFullLoadingStore } from '@store/full_loading_store';
import { searchResultAdManager } from '@features/ads/services/searchResultAdManager';
import {
  pickImageFromLibrary,
  pickImageFromFiles,
} from '../utils/imagePickerUtils';
import { useToast } from '@hooks/use_toast';
import {
  extractPillFeatures,
  hasExtractedFeatures,
  searchPillData,
} from '../utils/pillImageActionUtils';

/**
 * React 훅·네이티브 권한 리스너·Zustand 셀렉터 구독 없이 동작하는 순수 스토어 액션 모음.
 * 단순 상태 변경만 필요한 화면·컴포넌트에서 직접 호출해 불필요한 훅 중복 마운트를 제거합니다.
 */
export const pillImageStoreActions = {
  // 선택 또는 촬영한 이미지 제거
  handleImageRemove: (side: ImageSide) => {
    const { removeFrontImage, removeBackImage } = usePillImageStore.getState();
    if (side === 'front') {
      removeFrontImage();
    } else {
      removeBackImage();
    }
  },

  // 통합 크롭 모달에서 크롭·리사이즈가 완료된 이미지 커밋
  handleCropComplete: (side: ImageSide, croppedUri: string) => {
    const { setFrontImage, setBackImage, setActiveSide, setDirection } =
      usePillImageStore.getState();
    if (side === 'front') {
      setFrontImage(croppedUri);
      setActiveSide('front');
      setDirection('back');
    } else {
      setBackImage(croppedUri);
      setActiveSide('back');
      setDirection('front');
    }
  },

  // 카메라 촬영 핸들러
  handleCameraCapture: (imageUri: string) => {
    const {
      direction,
      setFrontImage,
      setBackImage,
      setActiveSide,
      setDirection,
    } = usePillImageStore.getState();
    if (direction === 'front') {
      setFrontImage(imageUri);
      setActiveSide('front');
      setDirection('back');
    } else {
      setBackImage(imageUri);
      setActiveSide('back');
    }
  },

  // 알약 촬영 방향 선택 (카메라 미니 슬롯 탭)
  handlePreviewPress: (direction: ImageSide) => {
    usePillImageStore.getState().setDirection(direction);
  },

  // 카메라 권한 모달 닫기 핸들러
  handlePermissionAlertClose: () => {
    usePillImageStore.getState().setShowPermissionAlert(false);
  },

  // 등록 이미지 전체 초기화
  resetPillImages: () => {
    usePillImageStore.getState().resetPillImages();
  },
};

/**
 * 이미지 소스 선택(카메라 촬영·앨범·파일 탐색기) 전용 경량 훅.
 * useCameraPermission 네이티브 리스너는 실제 카메라 진입을 담당하는 ImageSourceBottomSheet 1곳에서만 마운트합니다.
 */
export const usePillImageSourceActions = () => {
  const { showToast } = useToast();
  const router = useRouter();
  const { hasPermission, requestPermission } = useCameraPermission();

  // 통합 BottomSheet에서 '촬영하기' 선택 시 카메라 실행
  const handleSourceCamera = useCallback(
    async (side: ImageSide) => {
      const { pillImages, setDirection, setShowPermissionAlert } =
        usePillImageStore.getState();
      // front가 비어 있으면 back 탭 진입이어도 앞면부터 채우도록 보정
      const targetDirection: ImageSide = pillImages.front ? side : 'front';

      if (hasPermission) {
        setDirection(targetDirection);
        router.push('/camera');
        return;
      }

      const isGranted = await requestPermission();
      if (isGranted) {
        setDirection(targetDirection);
        router.push('/camera');
      } else {
        setShowPermissionAlert(true);
      }
    },
    [hasPermission, requestPermission, router],
  );

  // 통합 BottomSheet에서 '앨범' 또는 '파일 탐색기' 선택 시 이미지 선택 처리
  const handleSourcePick = useCallback(
    async (type: 'album' | 'file', side: ImageSide): Promise<boolean> => {
      try {
        const { pillImages } = usePillImageStore.getState();
        const isEmpty = !pillImages.front && !pillImages.back;
        // 0장 상태에서는 최대 2장 동시 선택 허용, 기존 교체 또는 back 추가 시 1장 선택
        const limit = isEmpty ? 2 : 1;

        const images =
          type === 'album'
            ? await pickImageFromLibrary(limit)
            : await pickImageFromFiles(limit);

        if (!images || images.length === 0) {
          return false;
        }

        if (isEmpty && images.length >= 2) {
          const queue: CropQueueItem[] = [
            { ...images[0], side: 'front' },
            { ...images[1], side: 'back' },
          ];
          useImageCropModalStore.getState().openCropQueue(queue);
          return true;
        }

        // front가 비어 있는 상태에서 back 슬롯으로 단건 추가한 경우도 front부터 채워 일관성 유지
        const resolvedSide: ImageSide =
          side === 'back' && !pillImages.front ? 'front' : side;

        useImageCropModalStore
          .getState()
          .openCropQueue([{ ...images[0], side: resolvedSide }]);
        return true;
      } catch (e) {
        logger.error(e);
        showToast({
          type: 'error',
          message: '이미지 선택 중 오류가 발생했습니다.',
        });
        return false;
      }
    },
    [showToast],
  );

  return {
    handleSourceCamera,
    handleSourcePick,
  };
};

/**
 * 알약 이미지 분석·검색 실행 전용 경량 훅.
 * 전면 광고·라우팅·토스트가 필요한 ImageSearchButton 1곳에서만 마운트합니다.
 */
export const usePillImageSearchAction = () => {
  const { showInterstitial } = useInterstitialAd();
  const { showToast } = useToast();
  const router = useRouter();

  // 이미지 검색 실행 (1장 또는 2장 지원)
  const handleSearch = useCallback(async () => {
    const { pillImages, setIsSearching } = usePillImageStore.getState();
    const {
      resetSearchResults,
      setSearchParam,
      setSearchResultData,
      setTotalDataCount,
      setIsLoading,
    } = useSearchResultListStore.getState();

    const { front, back } = pillImages;
    const primaryUri = front ?? back;

    if (!primaryUri) {
      showToast({ message: '알약 이미지를 1장 이상 등록해 주세요.' });
      return;
    }

    const secondaryUri = front && back ? back : null;
    const { setShow, setHide } = useFullLoadingStore.getState();
    setShow('이미지를 분석하여 알약을 찾는 중입니다...');
    resetSearchResults();
    setIsSearching(true);
    let apiError: any = null;

    try {
      const searchPromise = (async () => {
        try {
          const searchParam = await extractPillFeatures(
            primaryUri,
            secondaryUri,
          );
          logger.info(
            `[IMAGE-SEARCH] Extracted features: ${JSON.stringify(searchParam)}`,
          );

          if (!hasExtractedFeatures(searchParam)) {
            return { isEmpty: true, totalDataCount: 0, results: [] };
          }

          setSearchParam(searchParam);
          const { totalDataCount, results } = await searchPillData(searchParam);
          return { isEmpty: false, totalDataCount, results };
        } catch (e) {
          apiError = e;
          return null;
        }
      })();

      const adPromise = new Promise<void>((resolve) =>
        showInterstitial(() => resolve(), 'IMAGE_SEARCH'),
      );
      await adPromise;

      const searchData = await searchPromise;
      if (apiError || !searchData) {
        logger.error(
          `[IMAGE-SEARCH] Failed to image search. ${apiError?.stack || apiError}`,
        );
        showToast({
          type: 'error',
          message: '이미지 분석에 실패했습니다. 다시 시도해 주세요.',
        });
        return;
      }

      if (searchData.isEmpty) {
        showToast({
          message:
            '알약의 특징을 인식하지 못했어요.\n다시 촬영하거나 식별 검색을 이용해 보세요.',
          duration: 4000,
        });
        return;
      }

      searchResultAdManager.preloadAd().catch(() => {});

      setSearchResultData(searchData.results);
      setTotalDataCount(searchData.totalDataCount);
      useAppTrackStore.getState().increaseCoreActionCount('image_search');
      router.push('/pill-search-result-list');
    } finally {
      setIsLoading(false);
      setIsSearching(false);
      setHide();
    }
  }, [router, showInterstitial, showToast]);

  return {
    handleSearch,
  };
};

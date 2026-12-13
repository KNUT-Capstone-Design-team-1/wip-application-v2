import { useCallback } from 'react';
import { useSearchIdStore } from '../store/search_id_store';
import { useMarkStore } from '../store/mark_store';
import { identificationSearchService } from '../services/identification_search_service';
import { getToggledArrayValue } from '../services/identification_filter_toggle_service';
import { router } from 'expo-router';
import { useSearchResultListStore } from '../../pill_search_result_list/store/search_result_list_store';
import logger from '@utils/logger';
import { searchResultAdManager } from '@features/ads/services/searchResultAdManager';
import { Keyboard } from 'react-native';

// 식별 검색 상태 및 검색 실행 로직을 관리하는 커스텀 훅 (Presentation Layer)
export const useSelectedSearchId = () => {
  const setIsExactMatch = useSearchIdStore((state) => state.setIsExactMatch);

  // 텍스트 입력 변경 핸들러
  const searchIdInputChangeHandler = useCallback(
    (text: string, key: string) => {
      const {
        setSideLabelFrontText,
        setSideLabelBackText,
        setProductNameText,
        setCompanyName,
      } = useSearchIdStore.getState();

      switch (key) {
        case 'front':
          setSideLabelFrontText(text);
          break;

        case 'back':
          setSideLabelBackText(text);
          break;

        case 'product':
          setProductNameText(text);
          break;

        case 'company':
          setCompanyName(text);
          break;

        default:
          logger.warn(
            `[SEARCH-ID-INPUT-CHANGE-HANDLER] Unknown input key: ${key}`,
          );
      }
    },
    [],
  );

  // 라디오/체크박스 토글 선택 핸들러
  const radioButtonPressHandler = useCallback((value: string, key: string) => {
    const state = useSearchIdStore.getState();

    switch (key) {
      case 'manufacturerName':
        state.setManufacturerName(
          getToggledArrayValue(state.manufacturerName, value),
        );
        break;

      case 'dividerLineData':
        state.setDividerLineData(
          getToggledArrayValue(state.dividerLineData, value),
        );
        break;

      case 'shape':
        state.setShape(getToggledArrayValue(state.shape, value));
        break;

      case 'colors':
        state.setColors(getToggledArrayValue(state.colors, value));
        break;

      default:
        logger.warn(`[RADIO-BUTTON-PRESS-HANDLER] Unknown input key: ${key}`);
        return;
    }
  }, []);

  // 식별 검색 실행 핸들러
  const searchPillDatas = useCallback(async () => {
    try {
      Keyboard.dismiss();
      // 검색 액션 발생 즉시 Native 광고 1개 비동기 Preload 시작 (비차단)
      searchResultAdManager.preloadAd().catch(() => {});

      const rawParam = useSearchIdStore.getState().getSelectedSearchId();

      const {
        resetSearchResults,
        setSearchResultData,
        setSearchParam,
        setTotalDataCount,
      } = useSearchResultListStore.getState();

      resetSearchResults();

      router.navigate('/pill-search-result-list');

      const { results, totalCount, searchParam } =
        await identificationSearchService.searchPills(rawParam, {
          page: 1,
          limit: 30,
        });

      setSearchParam(searchParam);
      setTotalDataCount(totalCount);
      setSearchResultData(results);

      identificationSearchService.recordSearchAction();

      return results;
    } catch (e) {
      logger.error(
        `[PILL-IDENTIFICATION-SEARCH-HOOK] Failed to search pill datas: ${e}`,
      );

      return [];
    } finally {
      useSearchResultListStore.getState().setIsLoading(false);
    }
  }, []);

  // 검색 조건 전체 초기화 핸들러
  const resetButtonClickHandler = useCallback(() => {
    useSearchIdStore.getState().resetSelectedSearchId();
    useMarkStore.getState().resetSelectedMark();
  }, []);

  return {
    searchIdInputChangeHandler,
    radioButtonPressHandler,
    resetButtonClickHandler,
    searchPillDatas,
    setIsExactMatch,
  };
};

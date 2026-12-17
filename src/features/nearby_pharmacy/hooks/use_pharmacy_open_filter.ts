import { useState, useMemo, useCallback } from 'react';
import { usePharmacyToast } from '@features/nearby_pharmacy/hooks/use_pharmacy_toast';
import { INearbyPharmacies } from '@services/database/types';
import { isPharmacyOpenNow } from '@features/nearby_pharmacy/utils/business_hours';
import { usePharmacyCurrentTime } from '@features/nearby_pharmacy/hooks/use_pharmacy_current_time';
import { IUsePharmacyOpenFilterReturn } from '@features/nearby_pharmacy/types/nearby_pharmacy_hook_type';
import { PHARMACY_TOAST_MESSAGES } from '@features/nearby_pharmacy/constants/ui';

const EMPTY_PHARMACIES: INearbyPharmacies[] = [];

// 영업 중인 약국 필터링 상태 및 토글 로직을 관리하는 커스텀 훅
export const usePharmacyOpenFilter = (
  pharmacies: INearbyPharmacies[],
  onDeselectPharmacy: () => void,
): IUsePharmacyOpenFilterReturn => {
  // 주변 약국 전용 위치가 적용된 토스트 노출 훅
  const { showToast } = usePharmacyToast();

  // '영업 중인 약국만 표시' 필터 활성화 여부 상태
  const [isOpenOnly, setIsOpenOnly] = useState(false);

  // 필터가 활성화된 경우에만 1분 단위 현재 시각을 구독해 미사용 시 리렌더 차단(F-12)
  const currentTime = usePharmacyCurrentTime(isOpenOnly);

  // 영업 중인 약국 ID 집합을 원시 문자열로 축약해, 영업 상태 변동이 없으면 배열 참조를 유지한다.
  const openPharmacyIdKey = useMemo(() => {
    if (!isOpenOnly) {
      return null;
    }

    return pharmacies
      .filter((pharmacy) =>
        isPharmacyOpenNow(pharmacy.openTime, pharmacy.closeTime, currentTime),
      )
      .map((pharmacy) => pharmacy.id)
      .join('\u0000');
  }, [pharmacies, isOpenOnly, currentTime]);

  // openPharmacyIdKey가 동일하면 이전 배열 참조를 그대로 유지해 매분 Supercluster 재구축 방지(F-12)
  const displayedPharmacies = useMemo(() => {
    if (!isOpenOnly || openPharmacyIdKey === null) {
      return pharmacies;
    }

    if (openPharmacyIdKey === '') {
      return EMPTY_PHARMACIES;
    }

    const openIdSet = new Set(openPharmacyIdKey.split('\u0000'));
    return pharmacies.filter((pharmacy) => openIdSet.has(pharmacy.id));
  }, [pharmacies, isOpenOnly, openPharmacyIdKey]);

  // 영업 중인 약국만 표시 체크박스 토글 핸들러
  const handleToggleOpenOnly = useCallback(() => {
    const nextValue = !isOpenOnly;
    setIsOpenOnly(nextValue);

    // 필터 변경 시 기존 선택 카드 및 클러스터 목록 닫기
    onDeselectPharmacy();

    if (nextValue) {
      const now = new Date();
      const openCount = pharmacies.reduce(
        (count, pharmacy) =>
          count +
          (isPharmacyOpenNow(pharmacy.openTime, pharmacy.closeTime, now)
            ? 1
            : 0),
        0,
      );

      if (openCount === 0) {
        showToast({
          type: 'default',
          message: PHARMACY_TOAST_MESSAGES.NO_OPEN_PHARMACY,
        });
      } else {
        showToast({
          type: 'default',
          message: PHARMACY_TOAST_MESSAGES.OPEN_PHARMACY_COUNT(openCount),
        });
      }
    } else {
      showToast({
        type: 'default',
        message: PHARMACY_TOAST_MESSAGES.ALL_PHARMACIES,
      });
    }
  }, [isOpenOnly, onDeselectPharmacy, pharmacies, showToast]);

  return {
    isOpenOnly,
    displayedPharmacies,
    handleToggleOpenOnly,
  };
};

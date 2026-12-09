import { useEffect, useState } from 'react';
import { FunctionalFoodQuery } from '@services/database/queries';
import type {
  IFunctionalFoodClassification,
  IHealthFunctionalFoodRawMaterial,
} from '@services/database/types';
import logger from '@utils/logger';

interface IFunctionalFoodDetailState {
  reportNumber: string;
  data: IHealthFunctionalFoodRawMaterial | null;
  classifications: IFunctionalFoodClassification[];
}

// 미매칭 시 매 렌더마다 새 배열 참조 생성을 막기 위한 빈 배열 상수
const EMPTY_CLASSIFICATIONS: IFunctionalFoodClassification[] = [];

export const useFunctionalFoodDetail = (reportNumber?: string) => {
  const [result, setResult] = useState<IFunctionalFoodDetailState | null>(null);

  useEffect(() => {
    if (!reportNumber) return;

    let mounted = true;
    Promise.all([
      FunctionalFoodQuery.getFunctionalFoodByReportNumber(reportNumber),
      FunctionalFoodQuery.getFunctionalFoodClassifications(reportNumber),
    ])
      .then(([product, standards]) => {
        if (mounted) {
          setResult({
            reportNumber,
            data: product,
            classifications: standards,
          });
        }
      })
      .catch((error) => {
        logger.error('[FUNCTIONAL-FOOD-DETAIL] ' + String(error));
        // 실패 시에도 해당 reportNumber 조회 완료로 기록해야 isLoading이 해제됨
        if (mounted) {
          setResult({
            reportNumber,
            data: null,
            classifications: EMPTY_CLASSIFICATIONS,
          });
        }
      });

    return () => {
      mounted = false;
    };
  }, [reportNumber]);

  const isMatched =
    Boolean(reportNumber) && result?.reportNumber === reportNumber;

  return {
    data: isMatched ? (result?.data ?? null) : null,
    classifications: isMatched
      ? (result?.classifications ?? EMPTY_CLASSIFICATIONS)
      : EMPTY_CLASSIFICATIONS,
    isLoading: Boolean(reportNumber) && !isMatched,
  };
};

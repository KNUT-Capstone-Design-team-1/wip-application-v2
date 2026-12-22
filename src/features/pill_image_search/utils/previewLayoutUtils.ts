export interface ComputePreviewSizeParams {
  availableWidth: number;
  availableHeight: number;
  dockAreaHeight: number;
  minSize: number;
  maxSize: number;
}

/**
 * 가용 영역 너비와 높이(썸네일 독 높이 제외)를 기준으로
 * 정사각 프리뷰 카드의 반응형 한 변 길이를 계산합니다.
 */
export const computePreviewSize = ({
  availableWidth,
  availableHeight,
  dockAreaHeight,
  minSize,
  maxSize,
}: ComputePreviewSizeParams): number => {
  const constrained = Math.min(
    availableWidth,
    availableHeight - dockAreaHeight,
    maxSize,
  );
  return Math.max(minSize, constrained);
};

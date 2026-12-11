import type { GuideStep, Rect } from '../types/guide_type';
import {
  TOOLTIP_GAP,
  ESTIMATED_CARD_HEIGHT,
  TOOLTIP_MARGIN,
  TOOLTIP_PADDING_H,
} from '../constants/guide_tooltip_constant';
import { computeCutout, resolveTooltipSide } from './guide_measure';

const MAX_TOOLTIP_CARD_WIDTH = 420;
const STANDALONE_VERTICAL_MARGIN = 16;

export interface TooltipLayout {
  isStandalone: boolean;
  cutout: Rect;
  isCircle: boolean;
  circleCenter: { x: number; y: number };
  circleRadius: number;
  side: 'top' | 'bottom';
  top: number;
  cardLeft: number;
  maxCardWidth: number;
  maxCardHeight: number;
  slideWidth: number;
  // 말풍선 좌측 기준에서의 화살표 중심 x
  arrowCenterX: number;
}

/**
 * 측정된 타겟 rect 와 카드 높이 등으로부터 오버레이가 그릴 컷아웃/말풍선 위치를 계산.
 * standalone 스텝일 때는 컷아웃 없이 화면 중앙에 배치한다.
 */
export function computeTooltipLayout(args: {
  rect: Rect | null;
  cardHeight: number;
  step: GuideStep;
  windowWidth: number;
  windowHeight: number;
  insetTop: number;
  insetBottom: number;
  defaultPadding: number;
}): TooltipLayout {
  const {
    rect,
    cardHeight,
    step,
    windowWidth,
    windowHeight,
    insetTop,
    insetBottom,
    defaultPadding,
  } = args;

  const isStandalone = Boolean(step.standalone);
  const maxCardWidth = Math.min(
    windowWidth - TOOLTIP_MARGIN * 2,
    MAX_TOOLTIP_CARD_WIDTH,
  );
  const maxCardHeight = Math.max(
    200,
    windowHeight - insetTop - insetBottom - STANDALONE_VERTICAL_MARGIN * 2,
  );
  const cardLeft = Math.max(TOOLTIP_MARGIN, (windowWidth - maxCardWidth) / 2);

  const padding = step.padding ?? defaultPadding;
  const cutout: Rect =
    !isStandalone && rect
      ? computeCutout(rect, padding)
      : { x: 0, y: 0, width: 0, height: 0 };

  const isCircle = !isStandalone && step.shape === 'circle';
  const circleCenter = {
    x: cutout.x + cutout.width / 2,
    y: cutout.y + cutout.height / 2,
  };
  const circleRadius = Math.max(cutout.width, cutout.height) / 2;

  const side =
    !isStandalone && rect
      ? resolveTooltipSide(cutout, windowHeight, step.tooltipPosition)
      : 'bottom';

  const estHeight = Math.min(
    cardHeight || (isStandalone ? 340 : ESTIMATED_CARD_HEIGHT),
    maxCardHeight,
  );

  const rawTop = isStandalone
    ? (windowHeight - estHeight) / 2
    : side === 'bottom'
      ? cutout.y + cutout.height + TOOLTIP_GAP
      : cutout.y - TOOLTIP_GAP - estHeight;

  const verticalPad = isStandalone ? STANDALONE_VERTICAL_MARGIN : 8;
  const top = Math.max(
    insetTop + verticalPad,
    Math.min(rawTop, windowHeight - insetBottom - estHeight - verticalPad),
  );

  const slideWidth = maxCardWidth - TOOLTIP_PADDING_H * 2;

  const ARROW_EDGE_PAD = 20;
  const targetCenterX = rect ? cutout.x + cutout.width / 2 : windowWidth / 2;
  const arrowCenterX = Math.max(
    ARROW_EDGE_PAD,
    Math.min(targetCenterX - cardLeft, maxCardWidth - ARROW_EDGE_PAD),
  );

  return {
    isStandalone,
    cutout,
    isCircle,
    circleCenter,
    circleRadius,
    side,
    top,
    cardLeft,
    maxCardWidth,
    maxCardHeight,
    slideWidth,
    arrowCenterX,
  };
}

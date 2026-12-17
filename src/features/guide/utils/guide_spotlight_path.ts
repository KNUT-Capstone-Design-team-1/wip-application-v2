import type { Rect } from '../types/guide_type';

interface SpotlightOverlayPathParams {
  windowWidth: number;
  windowHeight: number;
  hasCutout: boolean;
  isCircle: boolean;
  circleCenter: { x: number; y: number };
  circleRadius: number;
  cutout: Rect;
  borderRadius: number;
}

/**
 * 풀스크린 SVG <Mask> 오프스크린 알파 비트맵을 만들지 않고
 * 단일 <Path fillRule="evenodd"> 로 딤 배경과 스포트라이트 구멍을 그리기 위한 SVG path 생성.
 */
export const buildSpotlightOverlayPath = ({
  windowWidth,
  windowHeight,
  hasCutout,
  isCircle,
  circleCenter,
  circleRadius,
  cutout,
  borderRadius,
}: SpotlightOverlayPathParams): string => {
  const outerRect = `M 0 0 H ${windowWidth} V ${windowHeight} H 0 Z`;

  if (!hasCutout) {
    return outerRect;
  }

  if (isCircle) {
    const r = Math.max(0, circleRadius);
    if (r === 0) {
      return outerRect;
    }
    const { x: cx, y: cy } = circleCenter;
    const circleSubpath = `M ${cx - r} ${cy} a ${r} ${r} 0 1 0 ${r * 2} 0 a ${r} ${r} 0 1 0 ${-r * 2} 0 Z`;
    return `${outerRect} ${circleSubpath}`;
  }

  const { x, y, width, height } = cutout;
  if (width <= 0 || height <= 0) {
    return outerRect;
  }

  const r = Math.max(0, Math.min(borderRadius, width / 2, height / 2));
  const rectSubpath =
    r === 0
      ? `M ${x} ${y} h ${width} v ${height} h ${-width} Z`
      : `M ${x + r} ${y} h ${width - 2 * r} a ${r} ${r} 0 0 1 ${r} ${r} v ${height - 2 * r} a ${r} ${r} 0 0 1 ${-r} ${r} h ${-(width - 2 * r)} a ${r} ${r} 0 0 1 ${-r} ${-r} v ${-(height - 2 * r)} a ${r} ${r} 0 0 1 ${r} ${-r} Z`;

  return `${outerRect} ${rectSubpath}`;
};

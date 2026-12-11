import type { GuideTour } from '@features/guide';
import { PILL_SHOOTING_GUIDE } from './pillImageSearch';

// 이미지 검색 통합 가이드 투어 (촬영 가이드 → 사진 등록·확인 → 검색하기)
export const IMAGE_TOUR: GuideTour = {
  id: 'pill_image_search',
  version: 2,
  visibility: 'once',
  tooltipMode: 'button',
  animation: 'scale',
  steps: [
    {
      id: 'img.guide',
      standalone: true,
      title: PILL_SHOOTING_GUIDE.title,
      subtitle: PILL_SHOOTING_GUIDE.contentTitle,
      description: PILL_SHOOTING_GUIDE.contentDescription,
      image: PILL_SHOOTING_GUIDE.contentImage,
    },
    {
      id: 'img.dock',
      title: '사진 등록 및 확인',
      description:
        '위 카드를 눌러 촬영하거나 앨범에서 선택할 수 있어요. 1장만으로도 검색 가능하며, 돋보기 버튼으로 각인을 크게 확인할 수 있어요.',
      shape: 'rectangle',
    },
    {
      id: 'img.search',
      title: '검색하기',
      description:
        '알약 사진을 1장 이상 올리면 이 버튼이 활성화돼요. 눌러서 비슷한 알약을 찾아보세요.',
      shape: 'rectangle',
    },
  ],
};

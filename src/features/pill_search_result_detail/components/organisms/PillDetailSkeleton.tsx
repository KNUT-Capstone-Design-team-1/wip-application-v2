import React, { memo } from 'react';
import { View } from 'react-native';
import { px } from '@utils/responsive';
import { useSkeletonAnimation } from '../../hooks/use_skeleton_animation';
import { styles } from '../../styles/organisms/PillDetailSkeleton';
import SkeletonBox from '../atoms/SkeletonBox';

const INFO_ROW_INDICES = [0, 1, 2, 3, 4, 5, 6, 7];
const SECTION_INDICES = [0, 1, 2];

const PillDetailSkeleton = () => {
  // 26개 박스가 단일 Animated.loop를 공유하도록 최상단에서 1회만 생성
  const opacity = useSkeletonAnimation();

  return (
    <View style={styles.container}>
      {/* 이미지 스켈레톤 */}
      <View style={styles.imageContainer}>
        <SkeletonBox
          width={'100%'}
          height={px(180)}
          borderRadius={px(8)}
          opacity={opacity}
        />
      </View>

      {/* 정보 스켈레톤 */}
      <View style={styles.infoContainer}>
        {/* 제목 */}
        <View style={styles.titleRow}>
          <SkeletonBox width="70%" height={px(24)} opacity={opacity} />
          <SkeletonBox width={px(20)} height={px(20)} opacity={opacity} />
        </View>

        {/* 정보 행들 */}
        <View style={styles.infoRows}>
          {INFO_ROW_INDICES.map((index) => (
            <View key={index} style={styles.infoRow}>
              <SkeletonBox width={px(80)} height={px(16)} opacity={opacity} />
              <SkeletonBox width="60%" height={px(16)} opacity={opacity} />
            </View>
          ))}
        </View>

        {/* 더보기 버튼 */}
        <View style={styles.moreButtonContainer}>
          <SkeletonBox width={px(60)} height={px(16)} opacity={opacity} />
        </View>

        {/* 섹션들 */}
        <View style={styles.sections}>
          {SECTION_INDICES.map((index) => (
            <View key={index} style={styles.section}>
              <SkeletonBox width={px(120)} height={px(20)} opacity={opacity} />
              <View style={styles.sectionContent}>
                <SkeletonBox width="100%" height={px(60)} opacity={opacity} />
              </View>
            </View>
          ))}
        </View>
      </View>
    </View>
  );
};

export default memo(PillDetailSkeleton);

import React from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { CircleQuestionMark } from 'lucide-react-native';
import { COLOR } from '@constants/color';
import { fontPx } from '@utils/responsive';
import ImagePreviewStage from '../components/organisms/ImagePreviewStage';
import ImageSearchInfo from '../components/organisms/ImageSearchInfo';
import ImageSearchButton from '../components/organisms/ImageSearchButton';
import ImageDetailModal from '../components/organisms/ImageDetailModal';
import ImageCropModal from '../components/organisms/ImageCropModal';
import { CameraPermissionAlert } from '../components/molecules/CameraPermissionAlert';
import { usePillImageStore } from '../store/pill_image_store';
import { usePillImageActions } from '../hooks/usePillImageActions';
import { imageSearchGuide } from '../guide';
import { styles } from '../styles/PillImageSearch';

// TODO: 검색 중 취소 로직 필요 (사용자의 뒤로가기, 외부에서 종료)

const PillImageSearch = () => {
  const showPermissionAlert = usePillImageStore(
    (state) => state.showPermissionAlert,
  );
  const { handlePermissionAlertClose } = usePillImageActions();
  const replay = imageSearchGuide.useReplay();

  return (
    <View style={styles.container}>
      <Pressable
        onPress={replay}
        hitSlop={8}
        style={styles.guideButton}
        accessibilityRole="button"
        accessibilityLabel="사용법 보기"
      >
        <CircleQuestionMark size={fontPx(22)} color={COLOR['secondary']} />
      </Pressable>

      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        bounces={false}
      >
        <View style={styles.innerContent}>
          <ImagePreviewStage />
          <ImageSearchInfo />
        </View>
      </ScrollView>

      <ImageSearchButton />
      <ImageDetailModal />
      <ImageCropModal />

      <CameraPermissionAlert
        visible={showPermissionAlert}
        onClose={handlePermissionAlertClose}
        onCancel={handlePermissionAlertClose}
      />
    </View>
  );
};

export default imageSearchGuide.wrap(PillImageSearch);
